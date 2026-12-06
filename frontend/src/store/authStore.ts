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
  /** rooms this browser has recently created/joined (client-side memory) */
  recentRooms: Room[]
  setUser: (u: User | null) => void
  setSession: (u: User, token: string) => void
  setTheme: (t: Theme) => void
  setSound: (v: boolean) => void
  rememberRoom: (r: Room) => void
  forgetRoom: (id: string) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      theme: 'dark',
      soundEnabled: true,
      recentRooms: [],
      setUser: (user) => set({ user }),
      setSession: (user, token) => set({ user, token }),
      setTheme: (theme) => set({ theme }),
      setSound: (soundEnabled) => set({ soundEnabled }),
      rememberRoom: (r) =>
        set((s) => ({ recentRooms: [r, ...s.recentRooms.filter((x) => x.id !== r.id)].slice(0, 12) })),
      forgetRoom: (id) => set((s) => ({ recentRooms: s.recentRooms.filter((x) => x.id !== id) })),
      logout: () => set({ user: null, token: null, recentRooms: [] }),
    }),
    { name: 'vibechat-auth' },
  ),
)
