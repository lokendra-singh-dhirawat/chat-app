import type { User } from '@/types/user'
import { useAuthStore } from '@/store/authStore'
import { request, unwrap } from './api'

export const normalizeUser = (r: any, fallbackAvatar?: string): User => ({
  id: String(r.id ?? r._id ?? r.userId),
  username: String(r.username ?? r.name ?? 'Unknown'),
  avatar: String(r.avatar ?? fallbackAvatar ?? useAuthStore.getState().user?.avatar ?? '🦊'),
})

export const userService = {
  /** POST /api/users/join { username } -> { user, token } */
  async createSession(username: string, avatar: string): Promise<{ user: User; token: string }> {
    const res = await request('/users/join', { method: 'POST', json: { username } })
    const data = unwrap<{ user: any; token: string }>(res)
    const user = normalizeUser(data.user ?? data, avatar)
    return { user, token: String(data.token ?? '') }
  },
  /** PATCH /api/users/:id { username } */
  async updateUsername(id: string, username: string): Promise<User> {
    const res = await request(`/users/${id}`, { method: 'PATCH', json: { username } })
    return normalizeUser(unwrap(res, 'user'))
  },
}
