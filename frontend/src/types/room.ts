export interface Room {
  id: string
  name: string
  description: string
  code: string
  isPrivate: boolean
  adminId?: string
  memberCount?: number
}

export interface CreateRoomInput {
  name: string
  description: string
  isPrivate: boolean
}
