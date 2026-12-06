import type { Poll } from '@/types/poll'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizePoll = (p: any, myId?: string): Poll => {
  const options = (p.options ?? []).map((o: any, i: number) => ({
    id: String(o.id ?? o._id ?? i),
    text: String(o.text ?? o.label ?? o),
    votes: Array.isArray(o.votes) ? o.votes.length : Number(o.votes ?? o.count ?? 0),
    _voters: Array.isArray(o.votes) ? o.votes.map(String) : Array.isArray(o.voters) ? o.voters.map(String) : undefined,
  }))
  const mine = myId ? options.find((o: any) => o._voters?.includes(myId)) : undefined
  return {
    id: String(p.id ?? p._id),
    roomId: String(p.roomCode ?? p.roomId ?? p.room),
    question: String(p.question),
    options: options.map(({ _voters, ...o }: any) => o),
    createdBy: p.createdBy ? String(p.createdBy) : undefined,
    createdAt: String(p.createdAt ?? new Date().toISOString()),
    myVote: mine ? mine.id : (p.myVote ?? null),
  }
}

export const pollService = {
  /** Polls arrive live via poll:created and poll:updated socket events */
  async list(_roomCode: string, _myId?: string): Promise<Poll[]> {
    return []
  },
  create: (roomCode: string, question: string, options: string[]) =>
    emitAck(E.emit.createPoll, { roomCode, question, options }),
  vote: (_roomCode: string, pollId: string, optionId: string) =>
    emitAck(E.emit.vote, { pollId, optionId }),
}
