import type { User } from '@/types/user'
import { request, unwrap } from './api'

export const normalizeUser = (r: any): User => ({
  id: String(r.id ?? r._id ?? r.userId),
  username: String(r.username ?? r.name ?? 'Unknown'),
  avatar: String(r.avatar ?? '🦊'),
})

export const userService = {
  /** INTEGRATION POINT: POST /users { username, avatar } */
  async createSession(username: string, avatar: string): Promise<User> {
    const res = await request('/users', { method: 'POST', json: { username, avatar } })
    return normalizeUser(unwrap(res, 'user'))
  },
  /** INTEGRATION POINT: PATCH /users/:id { username } */
  async updateUsername(id: string, username: string): Promise<User> {
    const res = await request(`/users/${id}`, { method: 'PATCH', json: { username } })
    return normalizeUser(unwrap(res, 'user'))
  },
}
