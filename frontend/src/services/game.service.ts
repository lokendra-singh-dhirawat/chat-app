import type { GameSession, GameType } from '@/types/game'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizeGame = (g: any): GameSession => g as GameSession

export const gameService = {
  start: (roomCode: string, gameType: GameType, totalRounds?: number) =>
    emitAck(E.emit.gameStart, { roomCode, gameType, ...(gameType === 'trivia' && totalRounds ? { totalRounds } : {}) }),
  choose: (roomCode: string, gameId: string, choice: 'truth' | 'dare') => emitAck(E.emit.gameAction, { roomCode, gameId, action: 'choose', choice }),
  complete: (roomCode: string, gameId: string) => emitAck(E.emit.gameAction, { roomCode, gameId, action: 'complete' }),
  skip: (roomCode: string, gameId: string) => emitAck(E.emit.gameAction, { roomCode, gameId, action: 'skip' }),
  answer: (roomCode: string, gameId: string, optionIndex: number) => emitAck(E.emit.gameAction, { roomCode, gameId, action: 'answer', optionIndex }),
  next: (roomCode: string, gameId: string) => emitAck(E.emit.gameAction, { roomCode, gameId, action: 'next' }),
  end: (roomCode: string, gameId: string) => emitAck(E.emit.gameAction, { roomCode, gameId, action: 'end' }),
}
