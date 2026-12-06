import type { Poll } from '@/types/poll'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizePoll = (p: any): Poll => ({
  id: p.id,
  roomCode: p.roomCode,
  question: p.question,
  createdBy: p.createdBy,
  createdByUsername: p.createdByUsername,
  createdAt: p.createdAt,
  isClosed: !!p.isClosed,
  totalVotes: p.totalVotes ?? 0,
  options: (p.options ?? []).map((o: any) => ({ id: o.id, text: o.text, votes: o.votes ?? 0, percentage: o.percentage ?? 0, voters: o.voters ?? [] })),
})

export const pollService = {
  create: (roomCode: string, question: string, options: string[]) => emitAck(E.emit.createPoll, { roomCode, question, options }),
  vote: (pollId: string, optionId: string) => emitAck(E.emit.vote, { pollId, optionId }),
}
