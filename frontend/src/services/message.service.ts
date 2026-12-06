import type { Message } from '@/types/message'
import { request, unwrap } from './api'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizeMessage = (m: any): Message => {
  const reactions: Record<string, string[]> = {}
  if (Array.isArray(m.reactions)) {
    for (const r of m.reactions) {
      const emoji = r.emoji ?? r.reaction
      if (emoji) reactions[emoji] = (r.users ?? r.userIds ?? []).map(String)
    }
  } else if (m.reactions && typeof m.reactions === 'object') {
    for (const [k, v] of Object.entries(m.reactions)) reactions[k] = Array.isArray(v) ? v.map(String) : []
  }
  const sender = m.user ?? m.sender ?? {}
  const reply = m.replyTo ?? m.reply ?? null
  return {
    id: String(m.id ?? m._id),
    roomId: String(m.roomId ?? m.room),
    type: m.type === 'system' || m.isSystem ? 'system' : 'user',
    userId: String(m.userId ?? sender.id ?? sender._id ?? ''),
    username: String(m.username ?? sender.username ?? ''),
    avatar: String(m.avatar ?? sender.avatar ?? '🦊'),
    content: String(m.content ?? m.text ?? ''),
    createdAt: String(m.createdAt ?? m.timestamp ?? new Date().toISOString()),
    edited: Boolean(m.edited ?? m.isEdited),
    replyTo: reply
      ? { id: String(reply.id ?? reply._id), username: String(reply.username ?? reply.user?.username ?? ''), content: String(reply.content ?? reply.text ?? '') }
      : null,
    reactions,
  }
}

export const messageService = {
  /** INTEGRATION POINT: GET /rooms/:id/messages */
  async history(roomId: string): Promise<Message[]> {
    const res = await request(`/rooms/${roomId}/messages`)
    return (unwrap<any[]>(res, 'messages') ?? []).map(normalizeMessage)
  },
  send: (roomId: string, content: string, replyToId?: string) =>
    emitAck(E.emit.sendMessage, { roomId, content, replyTo: replyToId }),
  edit: (roomId: string, messageId: string, content: string) =>
    emitAck(E.emit.editMessage, { roomId, messageId, content }),
  remove: (roomId: string, messageId: string) => emitAck(E.emit.deleteMessage, { roomId, messageId }),
  react: (roomId: string, messageId: string, emoji: string) =>
    emitAck(E.emit.react, { roomId, messageId, emoji }),
}
