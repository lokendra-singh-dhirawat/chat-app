import type { User } from '@/types/user'
import { request } from './api'
import { avatarFor } from '@/lib/utils'

export const userService = {
  /** POST /users/join → { user, token }. Avatar is local-only. */
  async join(username: string, avatar: string): Promise<{ user: User; token: string }> {
    const d = await request<{ user: any; token: string }>('/users/join', { method: 'POST', json: { username }, auth: false })
    return { user: { id: d.user.id, username: d.user.username, avatar }, token: d.token }
  },
  /** PATCH /users/:id */
  async updateUsername(user: User, username: string): Promise<User> {
    const d = await request<{ user: any }>(`/users/${user.id}`, { method: 'PATCH', json: { username } })
    return { id: d.user.id, username: d.user.username, avatar: user.avatar || avatarFor(user.id) }
  },
}
