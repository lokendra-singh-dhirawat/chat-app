import type { GameState, GameType } from '@/types/game'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizeGame = (g: any): GameState => ({
  id: String(g.id ?? g._id),
  roomId: String(g.roomId ?? g.room),
  type: g.type === 'trivia' ? 'trivia' : 'truth-or-dare',
  status: g.status === 'finished' || g.status === 'ended' ? 'finished' : 'active',
  players: (g.players ?? []).map((p: any) => ({ id: String(p.id ?? p._id ?? p.userId), username: String(p.username ?? p.name), avatar: p.avatar })),
  currentPlayerId: g.currentPlayerId ?? g.currentPlayer ?? null,
  choice: g.choice ?? null,
  prompt: g.prompt ?? null,
  question: g.question ? { text: String(g.question.text ?? g.question.question), options: (g.question.options ?? []).map(String) } : null,
  questionIndex: g.questionIndex,
  totalQuestions: g.totalQuestions,
  deadline: g.deadline ?? null,
  correctIndex: g.correctIndex ?? null,
  scores: g.scores ?? {},
})

export const gameService = {
  start: (roomId: string, type: GameType, playerId?: string) => emitAck(E.emit.gameStart, { roomId, type, playerId }),
  action: (roomId: string, gameId: string, action: string, value?: unknown) =>
    emitAck(E.emit.gameAction, { roomId, gameId, action, value }),
  end: (roomId: string, gameId: string) => emitAck(E.emit.gameEnd, { roomId, gameId }),
}
