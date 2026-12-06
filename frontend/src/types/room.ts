export interface Room {
  id: string
  code: string
  name: string
  description: string
  adminId: string
  memberCount?: number
  onlineCount?: number
}

export interface CreateRoomInput {
  name: string
  description: string
}
