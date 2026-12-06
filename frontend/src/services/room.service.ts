import type { CreateRoomInput, Room } from '@/types/room'
import type { Member } from '@/types/user'
import { request } from './api'

export const normalizeRoom = (r: any): Room => ({
  id: r.id,
  code: r.code,
  name: r.name,
  description: r.description ?? '',
  adminId: r.adminId,
  memberCount: r.memberCount,
  onlineCount: r.onlineCount,
})

export const normalizeMembers = (m: any): { members: Member[]; adminId: string } => ({
  adminId: m.adminId,
  members: (m.members ?? []).map((x: any) => ({ id: x.id, username: x.username, isOnline: !!x.isOnline, isAdmin: !!x.isAdmin })),
})

export const roomService = {
  /** POST /rooms */
  async create(input: CreateRoomInput): Promise<Room> {
    const d = await request<{ room: any }>('/rooms', { method: 'POST', json: { name: input.name, ...(input.description ? { description: input.description } : {}) } })
    return normalizeRoom(d.room)
  },
  /** POST /rooms/join { roomCode } */
  async join(roomCode: string): Promise<Room> {
    const d = await request<{ room: any }>('/rooms/join', { method: 'POST', json: { roomCode: roomCode.toUpperCase() } })
    return normalizeRoom(d.room)
  },
}
