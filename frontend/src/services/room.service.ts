import type { CreateRoomInput, Room } from '@/types/room'
import type { Member } from '@/types/user'
import { request, unwrap } from './api'

export const normalizeRoom = (r: any): Room => ({
  id: String(r.id ?? r._id ?? r.roomId),
  name: String(r.name ?? 'Untitled'),
  description: String(r.description ?? ''),
  code: String(r.code ?? r.inviteCode ?? r.roomCode ?? ''),
  isPrivate: Boolean(r.isPrivate ?? r.private ?? false),
  adminId: r.adminId ?? r.ownerId ?? r.createdBy ?? undefined,
  memberCount: r.memberCount ?? (Array.isArray(r.members) ? r.members.length : undefined),
})

export const normalizeMember = (m: any, adminId?: string): Member => {
  const id = String(m.id ?? m._id ?? m.userId)
  return {
    id,
    username: String(m.username ?? m.name ?? 'Unknown'),
    avatar: String(m.avatar ?? '🦊'),
    isAdmin: Boolean(m.isAdmin ?? m.role === 'admin') || (adminId !== undefined && id === adminId),
    status: m.status === 'away' || m.status === 'offline' ? m.status : m.online === false ? 'offline' : 'online',
  }
}

export const roomService = {
  /** INTEGRATION POINT: GET /rooms?userId= (rooms the user belongs to + public rooms) */
  async list(userId: string): Promise<Room[]> {
    const res = await request(`/rooms?userId=${encodeURIComponent(userId)}`)
    return (unwrap<any[]>(res, 'rooms') ?? []).map(normalizeRoom)
  },
  /** INTEGRATION POINT: POST /rooms */
  async create(input: CreateRoomInput, userId: string): Promise<Room> {
    const res = await request('/rooms', { method: 'POST', json: { ...input, userId } })
    return normalizeRoom(unwrap(res, 'room'))
  },
  /** INTEGRATION POINT: POST /rooms/join { code, userId } */
  async join(code: string, userId: string): Promise<Room> {
    const res = await request('/rooms/join', { method: 'POST', json: { code: code.toUpperCase(), userId } })
    return normalizeRoom(unwrap(res, 'room'))
  },
  /** INTEGRATION POINT: GET /rooms/:id/members */
  async members(roomId: string, adminId?: string): Promise<Member[]> {
    const res = await request(`/rooms/${roomId}/members`)
    return (unwrap<any[]>(res, 'members') ?? []).map((m) => normalizeMember(m, adminId))
  },
}
