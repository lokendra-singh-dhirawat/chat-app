export interface Message {
  id: string
  roomCode: string
  /** 'system' messages are local notices derived from real socket events */
  type: 'text' | 'system'
  senderId: string
  senderUsername: string
  content: string
  timestamp: string
  /** id of the message being replied to */
  replyTo?: string
  editedAt?: string
  /** emoji -> userIds */
  reactions: Record<string, string[]>
}
