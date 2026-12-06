import type { Message } from '@/types/message'
import { emitAck, SOCKET_EVENTS as E } from './socket'

export const normalizeMessage = (m: any): Message => ({
  id: m.id,
  roomCode: m.roomCode,
  type: m.type === 'system' ? 'system' : 'text',
  senderId: m.senderId,
  senderUsername: m.senderUsername,
  content: m.content,
  timestamp: m.timestamp,
  replyTo: m.replyTo || undefined,
  editedAt: m.editedAt || undefined,
  reactions: m.reactions ?? {},
})

export const messageService = {
  send: (roomCode: string, content: string, replyTo?: string) => emitAck(E.emit.sendMessage, { roomCode, content, ...(replyTo ? { replyTo } : {}) }),
  edit: (messageId: string, content: string) => emitAck(E.emit.editMessage, { messageId, content }),
  remove: (messageId: string) => emitAck(E.emit.deleteMessage, { messageId }),
  react: (messageId: string, emoji: string) => emitAck(E.emit.react, { messageId, emoji }),
}
