export interface ReplyRef {
  id: string
  username: string
  content: string
}

export interface Message {
  id: string
  roomId: string
  type: 'user' | 'system'
  userId: string
  username: string
  avatar: string
  content: string
  createdAt: string
  edited?: boolean
  replyTo?: ReplyRef | null
  /** emoji -> list of userIds */
  reactions: Record<string, string[]>
}
