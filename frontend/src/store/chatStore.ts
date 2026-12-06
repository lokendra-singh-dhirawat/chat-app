import { create } from 'zustand'
import type { Message } from '@/types/message'
import type { Room } from '@/types/room'
import type { Member } from '@/types/user'
import type { Poll } from '@/types/poll'
import type { GameState } from '@/types/game'

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'

interface ChatState {
  connection: ConnectionStatus
  activeRoomId: string | null
  activeRoom: Room | null
  availableRooms: Room[]
  messages: Record<string, Message[]>
  historyStatus: Record<string, 'loading' | 'ready' | 'error'>
  historyError: Record<string, string>
  members: Record<string, Member[]>
  typing: Record<string, { id: string; username: string }[]>
  polls: Record<string, Poll[]>
  games: Record<string, GameState | null>
  replyTo: Message | null
  editing: Message | null

  setConnection: (c: ConnectionStatus) => void
  setActiveRoom: (room: Room | null) => void
  setAvailableRooms: (r: Room[]) => void
  setMessages: (roomId: string, m: Message[]) => void
  upsertMessage: (m: Message) => void
  removeMessage: (roomId: string, id: string) => void
  setHistoryStatus: (roomId: string, s: 'loading' | 'ready' | 'error', err?: string) => void
  setMembers: (roomId: string, m: Member[]) => void
  setTyping: (roomId: string, users: { id: string; username: string }[]) => void
  setPolls: (roomId: string, p: Poll[]) => void
  upsertPoll: (p: Poll) => void
  setGame: (roomId: string, g: GameState | null) => void
  setReplyTo: (m: Message | null) => void
  setEditing: (m: Message | null) => void
}

export const useChatStore = create<ChatState>((set) => ({
  connection: 'disconnected',
  activeRoomId: null,
  activeRoom: null,
  availableRooms: [],
  messages: {},
  historyStatus: {},
  historyError: {},
  members: {},
  typing: {},
  polls: {},
  games: {},
  replyTo: null,
  editing: null,

  setConnection: (connection) => set({ connection }),
  setActiveRoom: (room) => set({ activeRoom: room, activeRoomId: room?.id ?? null, replyTo: null, editing: null }),
  setAvailableRooms: (availableRooms) => set({ availableRooms }),
  setMessages: (roomId, m) => set((s) => ({ messages: { ...s.messages, [roomId]: m } })),
  upsertMessage: (m) =>
    set((s) => {
      const list = s.messages[m.roomId] ?? []
      const i = list.findIndex((x) => x.id === m.id)
      const next = i >= 0 ? list.map((x, j) => (j === i ? m : x)) : [...list, m]
      return { messages: { ...s.messages, [m.roomId]: next } }
    }),
  removeMessage: (roomId, id) =>
    set((s) => ({ messages: { ...s.messages, [roomId]: (s.messages[roomId] ?? []).filter((m) => m.id !== id) } })),
  setHistoryStatus: (roomId, status, err) =>
    set((s) => ({
      historyStatus: { ...s.historyStatus, [roomId]: status },
      historyError: { ...s.historyError, [roomId]: err ?? '' },
    })),
  setMembers: (roomId, m) => set((s) => ({ members: { ...s.members, [roomId]: m } })),
  setTyping: (roomId, users) => set((s) => ({ typing: { ...s.typing, [roomId]: users } })),
  setPolls: (roomId, p) => set((s) => ({ polls: { ...s.polls, [roomId]: p } })),
  upsertPoll: (p) =>
    set((s) => {
      const list = s.polls[p.roomId] ?? []
      const i = list.findIndex((x) => x.id === p.id)
      // keep my own vote marker when the server broadcast doesn't carry it
      const merged = i >= 0 ? { ...p, myVote: p.myVote ?? list[i].myVote } : p
      return { polls: { ...s.polls, [p.roomId]: i >= 0 ? list.map((x, j) => (j === i ? merged : x)) : [...list, merged] } }
    }),
  setGame: (roomId, g) => set((s) => ({ games: { ...s.games, [roomId]: g } })),
  setReplyTo: (replyTo) => set({ replyTo, editing: null }),
  setEditing: (editing) => set({ editing, replyTo: null }),
}))
