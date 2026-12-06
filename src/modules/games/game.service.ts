import { v4 as uuidv4 } from 'uuid';
import { memoryStore } from '../../storage/memory.store';
import {
  GameSession,
  GameType,
  PublicGameSession,
  PublicTriviaQuestion,
  Room,
  TriviaQuestion,
  TriviaRoundResult,
} from '../../types';
import { AppError, ErrorCodes } from '../../utils/errors';
import { roomService } from '../rooms/room.service';
import { DARE_PROMPTS, TRIVIA_QUESTIONS, TRUTH_PROMPTS } from './game.data';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getTriviaQuestionById(id: string): TriviaQuestion | undefined {
  return TRIVIA_QUESTIONS.find((q) => q.id === id);
}

function toPublicTriviaQuestion(q: TriviaQuestion): PublicTriviaQuestion {
  return {
    id: q.id,
    question: q.question,
    options: q.options,
    category: q.category,
  };
}

export class GameService {
  private getEligiblePlayerIds(room: Room): string[] {
    const online = Array.from(room.memberIds).filter(
      (id) => memoryStore.users.get(id)?.isOnline
    );
    if (online.length > 0) {
      return online;
    }
    return Array.from(room.memberIds);
  }

  private pickRandomPlayer(room: Room, excludeUserId?: string): { id: string; username: string } {
    const eligible = this.getEligiblePlayerIds(room);
    if (eligible.length === 0) {
      throw new AppError(
        ErrorCodes.INVALID_GAME_ACTION,
        'No players available in this room',
        400
      );
    }

    const pool =
      excludeUserId && eligible.length > 1
        ? eligible.filter((id) => id !== excludeUserId)
        : eligible;

    const chosenId = pool[Math.floor(Math.random() * pool.length)];
    const user = memoryStore.users.get(chosenId);
    return {
      id: chosenId,
      username: user?.username || 'Unknown',
    };
  }

  private pickUnusedPrompt(
    prompts: string[],
    usedIndices: number[]
  ): { prompt: string; index: number } {
    let available = prompts
      .map((_, idx) => idx)
      .filter((idx) => !usedIndices.includes(idx));

    if (available.length === 0) {
      usedIndices.length = 0;
      available = prompts.map((_, idx) => idx);
    }

    const chosenIndex = available[Math.floor(Math.random() * available.length)];
    usedIndices.push(chosenIndex);
    return { prompt: prompts[chosenIndex], index: chosenIndex };
  }

  public startGame(
    actorUserId: string,
    rawRoomCode: string,
    gameType: GameType,
    totalRounds?: number
  ): PublicGameSession {
    const room = roomService.getRoomOrThrow(rawRoomCode);
    roomService.assertMember(room, actorUserId);

    const existingGameId = memoryStore.roomActiveGame.get(room.code);
    if (existingGameId) {
      const existing = memoryStore.games.get(existingGameId);
      if (existing && existing.status === 'active') {
        throw new AppError(
          ErrorCodes.GAME_ALREADY_ACTIVE,
          'A game is already active in this room. End it before starting a new one.',
          409
        );
      }
    }

    const now = new Date().toISOString();
    const gameId = uuidv4();

    let session: GameSession;

    if (gameType === 'truth_or_dare') {
      const firstPlayer = this.pickRandomPlayer(room);
      session = {
        id: gameId,
        roomId: room.id,
        roomCode: room.code,
        type: 'truth_or_dare',
        status: 'active',
        startedBy: actorUserId,
        startedAt: now,
        updatedAt: now,
        truthOrDare: {
          currentPlayerId: firstPlayer.id,
          currentPlayerUsername: firstPlayer.username,
          choice: null,
          prompt: null,
          turnNumber: 1,
          completedTurns: 0,
          skippedTurns: 0,
          usedPromptIndices: {
            truth: [],
            dare: [],
          },
        },
      };
    } else {
      const rounds = Math.min(
        Math.max(totalRounds ?? 5, 1),
        TRIVIA_QUESTIONS.length
      );
      const selectedQuestions = shuffleArray(TRIVIA_QUESTIONS).slice(0, rounds);
      const scores: Record<string, number> = {};
      for (const memberId of room.memberIds) {
        scores[memberId] = 0;
      }

      session = {
        id: gameId,
        roomId: room.id,
        roomCode: room.code,
        type: 'trivia',
        status: 'active',
        startedBy: actorUserId,
        startedAt: now,
        updatedAt: now,
        trivia: {
          currentRound: 1,
          totalRounds: rounds,
          questionIds: selectedQuestions.map((q) => q.id),
          currentAnswers: {},
          scores,
          lastRoundResult: null,
        },
      };
    }

    memoryStore.games.set(session.id, session);
    memoryStore.roomActiveGame.set(room.code, session.id);

    return this.toPublicGameSession(session);
  }

  public performAction(
    actorUserId: string,
    rawRoomCode: string,
    params: {
      gameId?: string;
      action: 'choose' | 'complete' | 'skip' | 'answer' | 'next' | 'end';
      choice?: 'truth' | 'dare';
      optionIndex?: number;
    }
  ): PublicGameSession {
    const room = roomService.getRoomOrThrow(rawRoomCode);
    roomService.assertMember(room, actorUserId);

    const gameId = params.gameId || memoryStore.roomActiveGame.get(room.code);
    if (!gameId) {
      throw new AppError(
        ErrorCodes.GAME_NOT_FOUND,
        'No active game found in this room',
        404
      );
    }

    const session = memoryStore.games.get(gameId);
    if (!session || session.roomCode !== room.code) {
      throw new AppError(
        ErrorCodes.GAME_NOT_FOUND,
        'The requested game session does not exist in this room',
        404
      );
    }

    if (session.status === 'ended') {
      throw new AppError(
        ErrorCodes.GAME_ALREADY_ENDED,
        'This game has already ended',
        400
      );
    }

    if (params.action === 'end') {
      if (actorUserId !== session.startedBy && actorUserId !== room.adminId) {
        throw new AppError(
          ErrorCodes.FORBIDDEN,
          'Only the game starter or room admin can end the game',
          403
        );
      }
      session.status = 'ended';
      session.updatedAt = new Date().toISOString();
      if (memoryStore.roomActiveGame.get(room.code) === session.id) {
        memoryStore.roomActiveGame.delete(room.code);
      }
      return this.toPublicGameSession(session);
    }

    if (session.type === 'truth_or_dare') {
      return this.handleTruthOrDareAction(room, session, actorUserId, params);
    }

    return this.handleTriviaAction(room, session, actorUserId, params);
  }

  private handleTruthOrDareAction(
    room: Room,
    session: GameSession,
    actorUserId: string,
    params: {
      action: 'choose' | 'complete' | 'skip' | 'answer' | 'next' | 'end';
      choice?: 'truth' | 'dare';
    }
  ): PublicGameSession {
    const state = session.truthOrDare!;

    if (params.action === 'choose') {
      if (actorUserId !== state.currentPlayerId) {
        throw new AppError(
          ErrorCodes.NOT_YOUR_TURN,
          'Only the selected player can choose truth or dare',
          403
        );
      }
      if (!params.choice) {
        throw new AppError(
          ErrorCodes.INVALID_GAME_ACTION,
          'choice ("truth" or "dare") is required for the choose action',
          400
        );
      }
      if (state.choice !== null) {
        throw new AppError(
          ErrorCodes.INVALID_GAME_ACTION,
          'You have already chosen for this turn. Complete or skip it first.',
          400
        );
      }

      const promptList =
        params.choice === 'truth' ? TRUTH_PROMPTS : DARE_PROMPTS;
      const usedList = state.usedPromptIndices[params.choice];
      const { prompt } = this.pickUnusedPrompt(promptList, usedList);

      state.choice = params.choice;
      state.prompt = prompt;
      session.updatedAt = new Date().toISOString();
      return this.toPublicGameSession(session);
    }

    if (params.action === 'complete' || params.action === 'skip') {
      if (
        actorUserId !== state.currentPlayerId &&
        actorUserId !== room.adminId
      ) {
        throw new AppError(
          ErrorCodes.NOT_YOUR_TURN,
          'Only the selected player or room admin can complete or skip this turn',
          403
        );
      }

      if (params.action === 'complete') {
        if (!state.prompt) {
          throw new AppError(
            ErrorCodes.INVALID_GAME_ACTION,
            'Choose truth or dare before completing your turn',
            400
          );
        }
        state.completedTurns += 1;
      } else {
        state.skippedTurns += 1;
      }

      const nextPlayer = this.pickRandomPlayer(room, state.currentPlayerId);
      state.currentPlayerId = nextPlayer.id;
      state.currentPlayerUsername = nextPlayer.username;
      state.choice = null;
      state.prompt = null;
      state.turnNumber += 1;
      session.updatedAt = new Date().toISOString();
      return this.toPublicGameSession(session);
    }

    throw new AppError(
      ErrorCodes.INVALID_GAME_ACTION,
      `Action "${params.action}" is not valid for Truth or Dare`,
      400
    );
  }

  private handleTriviaAction(
    room: Room,
    session: GameSession,
    actorUserId: string,
    params: {
      action: 'choose' | 'complete' | 'skip' | 'answer' | 'next' | 'end';
      optionIndex?: number;
    }
  ): PublicGameSession {
    const state = session.trivia!;

    if (params.action === 'answer') {
      if (
        typeof params.optionIndex !== 'number' ||
        params.optionIndex < 0 ||
        params.optionIndex > 3
      ) {
        throw new AppError(
          ErrorCodes.INVALID_GAME_ACTION,
          'optionIndex (0-3) is required to answer a trivia question',
          400
        );
      }

      if (state.currentAnswers[actorUserId] !== undefined) {
        throw new AppError(
          ErrorCodes.ALREADY_ANSWERED,
          'You have already answered the current trivia question',
          409
        );
      }

      if (state.scores[actorUserId] === undefined) {
        state.scores[actorUserId] = 0;
      }

      state.currentAnswers[actorUserId] = params.optionIndex;

      // Auto-advance once every eligible online player has answered
      const eligible = this.getEligiblePlayerIds(room);
      const allAnswered =
        eligible.length > 0 &&
        eligible.every((id) => state.currentAnswers[id] !== undefined);

      if (allAnswered) {
        this.finalizeTriviaRound(room, session);
      } else {
        session.updatedAt = new Date().toISOString();
      }

      return this.toPublicGameSession(session);
    }

    if (params.action === 'next') {
      if (actorUserId !== session.startedBy && actorUserId !== room.adminId) {
        throw new AppError(
          ErrorCodes.FORBIDDEN,
          'Only the game starter or room admin can advance the trivia round',
          403
        );
      }

      this.finalizeTriviaRound(room, session);
      return this.toPublicGameSession(session);
    }

    throw new AppError(
      ErrorCodes.INVALID_GAME_ACTION,
      `Action "${params.action}" is not valid for Quick Trivia`,
      400
    );
  }

  private finalizeTriviaRound(room: Room, session: GameSession): void {
    const state = session.trivia!;
    const questionId = state.questionIds[state.currentRound - 1];
    const question = getTriviaQuestionById(questionId);

    if (question) {
      const playerAnswers: TriviaRoundResult['playerAnswers'] = {};
      for (const [userId, optionIndex] of Object.entries(state.currentAnswers)) {
        const isCorrect = optionIndex === question.correctOptionIndex;
        if (isCorrect) {
          state.scores[userId] = (state.scores[userId] || 0) + 1;
        }
        const user = memoryStore.users.get(userId);
        playerAnswers[userId] = {
          username: user?.username || 'Unknown',
          optionIndex,
          isCorrect,
        };
      }

      state.lastRoundResult = {
        round: state.currentRound,
        question: question.question,
        correctOptionIndex: question.correctOptionIndex,
        correctAnswer: question.options[question.correctOptionIndex],
        playerAnswers,
      };
    }

    state.currentAnswers = {};

    if (state.currentRound >= state.totalRounds) {
      session.status = 'ended';
      if (memoryStore.roomActiveGame.get(room.code) === session.id) {
        memoryStore.roomActiveGame.delete(room.code);
      }
    } else {
      state.currentRound += 1;
    }

    session.updatedAt = new Date().toISOString();
  }

  public toPublicGameSession(session: GameSession): PublicGameSession {
    const base: PublicGameSession = {
      id: session.id,
      roomId: session.roomId,
      roomCode: session.roomCode,
      type: session.type,
      status: session.status,
      startedBy: session.startedBy,
      startedAt: session.startedAt,
      updatedAt: session.updatedAt,
    };

    if (session.truthOrDare) {
      const tod = session.truthOrDare;
      base.truthOrDare = {
        currentPlayerId: tod.currentPlayerId,
        currentPlayerUsername: tod.currentPlayerUsername,
        choice: tod.choice,
        prompt: tod.prompt,
        turnNumber: tod.turnNumber,
        completedTurns: tod.completedTurns,
        skippedTurns: tod.skippedTurns,
      };
    }

    if (session.trivia) {
      const trivia = session.trivia;
      const currentQuestion =
        session.status === 'active'
          ? getTriviaQuestionById(trivia.questionIds[trivia.currentRound - 1])
          : undefined;

      const scores = Object.entries(trivia.scores)
        .map(([userId, score]) => ({
          userId,
          username: memoryStore.users.get(userId)?.username || 'Unknown',
          score,
        }))
        .sort((a, b) => b.score - a.score);

      base.trivia = {
        currentRound: trivia.currentRound,
        totalRounds: trivia.totalRounds,
        currentQuestion: currentQuestion
          ? toPublicTriviaQuestion(currentQuestion)
          : null,
        answeredUserIds: Object.keys(trivia.currentAnswers),
        scores,
        lastRoundResult: trivia.lastRoundResult,
      };
    }

    return base;
  }
}

export const gameService = new GameService();
