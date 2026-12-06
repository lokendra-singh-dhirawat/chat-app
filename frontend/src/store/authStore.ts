import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/types/user'
import type { Room } from '@/types/room'

export type Theme = 'dark' | 'light' | 'system'

interface AuthState {
  user: User | null
  token: string | null
  theme: Theme
  soundEnabled: boolean
  /** rooms this browser recently created/joined (client-side memory; the backend has no room list) */
  recentRooms: Room[]
  /** message shown on the welcome page after a forced sign-out */
  notice: string
  setSession: (user: User, token: string) => void
  setUser: (u: User) => void
  setTheme: (t: Theme) => void
  setSound: (v: boolean) => void
  rememberRoom: (r: Room) => void
  forgetRoom: (code: string) => void
  logout: (notice?: string) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      theme: 'dark',
      soundEnabled: true,
      recentRooms: [],
      notice: '',
      setSession: (user, token) => set({ user, token, notice: '' }),
      setUser: (user) => set({ user }),
      setTheme: (theme) => set({ theme }),
      setSound: (soundEnabled) => set({ soundEnabled }),
      rememberRoom: (r) => set((s) => ({ recentRooms: [r, ...s.recentRooms.filter((x) => x.code !== r.code)].slice(0, 12) })),
      forgetRoom: (code) => set((s) => ({ recentRooms: s.recentRooms.filter((x) => x.code !== code) })),
      logout: (notice = '') => set({ user: null, token: null, recentRooms: [], notice }),
    }),
    { name: 'vibechat-auth', partialize: (s) => ({ user: s.user, token: s.token, theme: s.theme, soundEnabled: s.soundEnabled, recentRooms: s.recentRooms }) },
  ),
)
