import type { GameState, GameType } from '@/types/game'
import { useChatStore } from '@/store/chatStore'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizeGame = (g: any): GameState => {
  const roomKey = String(g.roomCode ?? g.roomId ?? g.room ?? '')
  const roomMembers = useChatStore.getState().members[roomKey] ?? []

  if (g.truthOrDare) {
    const tod = g.truthOrDare
    const players =
      roomMembers.length > 0
        ? roomMembers.map((m) => ({ id: m.id, username: m.username, avatar: m.avatar }))
        : [{ id: String(tod.currentPlayerId), username: String(tod.currentPlayerUsername) }]

    return {
      id: String(g.id),
      roomId: roomKey,
      type: 'truth-or-dare',
      status: g.status === 'ended' || g.status === 'finished' ? 'finished' : 'active',
      startedBy: g.startedBy ? String(g.startedBy) : undefined,
      players,
      currentPlayerId: tod.currentPlayerId ?? null,
      choice: tod.choice ?? null,
      prompt: tod.prompt ?? null,
      turnNumber: tod.turnNumber,
      completedTurns: tod.completedTurns,
      skippedTurns: tod.skippedTurns,
      question: null,
      scores: {},
    }
  }

  if (g.trivia) {
    const tr = g.trivia
    const scoresMap: Record<string, number> = {}
    const players = Array.isArray(tr.scores)
      ? tr.scores.map((s: any) => {
          scoresMap[String(s.userId)] = Number(s.score ?? 0)
          const member = roomMembers.find((m) => m.id === String(s.userId))
          return {
            id: String(s.userId),
            username: String(s.username),
            avatar: member?.avatar ?? '🦊',
          }
        })
      : roomMembers.map((m) => ({ id: m.id, username: m.username, avatar: m.avatar }))

    return {
      id: String(g.id),
      roomId: roomKey,
      type: 'trivia',
      status: g.status === 'ended' || g.status === 'finished' ? 'finished' : 'active',
      startedBy: g.startedBy ? String(g.startedBy) : undefined,
      players,
      currentPlayerId: null,
      choice: null,
      prompt: null,
      question: tr.currentQuestion
        ? {
            text: String(tr.currentQuestion.question),
            options: (tr.currentQuestion.options ?? []).map(String),
          }
        : null,
      questionIndex: typeof tr.currentRound === 'number' ? tr.currentRound - 1 : undefined,
      totalQuestions: tr.totalRounds,
      answeredUserIds: Array.isArray(tr.answeredUserIds) ? tr.answeredUserIds.map(String) : [],
      lastRoundResult: tr.lastRoundResult ?? null,
      deadline: null,
      correctIndex: null,
      scores: scoresMap,
    }
  }

  return {
    id: String(g.id ?? g._id),
    roomId: roomKey,
    type: g.type === 'trivia' ? 'trivia' : 'truth-or-dare',
    status: g.status === 'finished' || g.status === 'ended' ? 'finished' : 'active',
    players: [],
    scores: {},
  }
}

export const gameService = {
  start: (roomCode: string, type: GameType, _playerId?: string) =>
    emitAck(E.emit.gameStart, {
      roomCode,
      gameType: type === 'trivia' ? 'trivia' : 'truth_or_dare',
    }),
  action: (roomCode: string, gameId: string, action: string, value?: unknown) => {
    const payload: Record<string, unknown> = { roomCode, gameId, action }
    if (action === 'choose' && (value === 'truth' || value === 'dare')) {
      payload.choice = value
    } else if (action === 'answer' && typeof value === 'number') {
      payload.optionIndex = value
    }
    return emitAck(E.emit.gameAction, payload)
  },
  end: (roomCode: string, gameId: string) =>
    emitAck(E.emit.gameEnd, { roomCode, gameId, action: 'end' }),
}
