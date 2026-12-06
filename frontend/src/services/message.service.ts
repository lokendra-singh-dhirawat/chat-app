import type { Message } from '@/types/message'
import { useChatStore } from '@/store/chatStore'
import { request, unwrap } from './api'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizeMessage = (m: any, knownMessages?: Message[]): Message => {
  const reactions: Record<string, string[]> = {}
  if (Array.isArray(m.reactions)) {
    for (const r of m.reactions) {
      const emoji = r.emoji ?? r.reaction
      if (emoji) reactions[emoji] = (r.users ?? r.userIds ?? []).map(String)
    }
  } else if (m.reactions && typeof m.reactions === 'object') {
    for (const [k, v] of Object.entries(m.reactions)) reactions[k] = Array.isArray(v) ? v.map(String) : []
  }

  const roomKey = String(m.roomCode ?? m.roomId ?? m.room ?? '')
  const sender = m.user ?? m.sender ?? {}
  let replyTo: Message['replyTo'] = null

  if (typeof m.replyTo === 'string' && m.replyTo) {
    const pool = knownMessages ?? useChatStore.getState().messages[roomKey] ?? []
    const target = pool.find((x) => x.id === m.replyTo)
    replyTo = target
      ? { id: target.id, username: target.username, content: target.content }
      : { id: m.replyTo, username: 'Message', content: 'Original message' }
  } else if (m.replyTo && typeof m.replyTo === 'object') {
    const reply = m.replyTo
    replyTo = {
      id: String(reply.id ?? reply._id),
      username: String(reply.username ?? reply.senderUsername ?? reply.user?.username ?? ''),
      content: String(reply.content ?? reply.text ?? ''),
    }
  }

  return {
    id: String(m.id ?? m._id),
    roomId: roomKey,
    type: m.type === 'system' || m.isSystem ? 'system' : 'user',
    userId: String(m.senderId ?? m.userId ?? sender.id ?? sender._id ?? ''),
    username: String(m.senderUsername ?? m.username ?? sender.username ?? ''),
    avatar: String(m.avatar ?? sender.avatar ?? '🦊'),
    content: String(m.content ?? m.text ?? ''),
    createdAt: String(m.timestamp ?? m.createdAt ?? new Date().toISOString()),
    edited: Boolean(m.editedAt ?? m.edited ?? m.isEdited),
    replyTo,
    reactions,
  }
}

export const messageService = {
  /** GET /api/rooms/:roomCode/messages */
  async history(roomCode: string): Promise<Message[]> {
    const res = await request(`/rooms/${roomCode}/messages`)
    const rawList = unwrap<any[]>(res, 'messages') ?? []
    const normalized: Message[] = []
    for (const raw of rawList) {
      normalized.push(normalizeMessage(raw, normalized))
    }
    return normalized
  },
  send: (roomCode: string, content: string, replyToId?: string) =>
    emitAck(E.emit.sendMessage, { roomCode, content, ...(replyToId ? { replyTo: replyToId } : {}) }),
  edit: (_roomCode: string, messageId: string, content: string) =>
    emitAck(E.emit.editMessage, { messageId, content }),
  remove: (_roomCode: string, messageId: string) =>
    emitAck(E.emit.deleteMessage, { messageId }),
  react: (_roomCode: string, messageId: string, emoji: string) =>
    emitAck(E.emit.react, { messageId, emoji }),
}
