import type { CreateRoomInput, Room } from '@/types/room'
import type { Member } from '@/types/user'
import { request, unwrap } from './api'

export const normalizeRoom = (r: any): Room => {
  const code = String(r.code ?? r.inviteCode ?? r.roomCode ?? r.id ?? '').toUpperCase()
  return {
    // Key frontend room state by roomCode since all backend REST/socket endpoints address rooms by roomCode
    id: code,
    name: String(r.name ?? 'Untitled'),
    description: String(r.description ?? ''),
    code,
    isPrivate: Boolean(r.isPrivate ?? r.private ?? false),
    adminId: r.adminId ?? r.ownerId ?? r.createdBy ?? undefined,
    memberCount: r.memberCount ?? (Array.isArray(r.members) ? r.members.length : undefined),
  }
}

export const normalizeMember = (m: any, adminId?: string): Member => {
  const id = String(m.id ?? m._id ?? m.userId)
  const isOffline = m.isOnline === false || m.online === false || m.status === 'offline'
  return {
    id,
    username: String(m.username ?? m.name ?? 'Unknown'),
    avatar: String(m.avatar ?? '🦊'),
    isAdmin: Boolean(m.isAdmin ?? m.role === 'admin') || (adminId !== undefined && id === adminId),
    status: m.status === 'away' ? 'away' : isOffline ? 'offline' : 'online',
  }
}

export const roomService = {
  /** Optional public room listing (backend uses invite codes) */
  async list(_userId: string): Promise<Room[]> {
    return []
  },
  /** POST /api/rooms { name, description? } */
  async create(input: CreateRoomInput, _userId: string): Promise<Room> {
    const body: Record<string, string> = { name: input.name }
    if (input.description?.trim()) body.description = input.description.trim()
    const res = await request('/rooms', { method: 'POST', json: body })
    return normalizeRoom(unwrap(res, 'room'))
  },
  /** POST /api/rooms/join { roomCode } */
  async join(code: string, _userId: string): Promise<Room> {
    const res = await request('/rooms/join', { method: 'POST', json: { roomCode: code.trim().toUpperCase() } })
    return normalizeRoom(unwrap(res, 'room'))
  },
  /** GET /api/rooms/:roomCode/members */
  async members(roomCode: string, adminId?: string): Promise<Member[]> {
    const res = await request(`/rooms/${roomCode}/members`)
    const payload = unwrap<any>(res)
    const list = Array.isArray(payload) ? payload : (payload?.members ?? [])
    const resolvedAdminId = payload?.adminId ?? adminId
    return list.map((m: any) => normalizeMember(m, resolvedAdminId))
  },
  /** DELETE /api/rooms/:roomCode/members/:userId (admin only) */
  async removeMember(roomCode: string, userId: string): Promise<void> {
    await request(`/rooms/${roomCode}/members/${userId}`, { method: 'DELETE' })
  },
}
