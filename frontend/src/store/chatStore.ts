import { create } from 'zustand'
import type { Message } from '@/types/message'
import type { Room } from '@/types/room'
import type { Member } from '@/types/user'
import type { Poll } from '@/types/poll'
import type { GameSession } from '@/types/game'

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
export type TypingUser = { id: string; username: string }

interface ChatState {
  connection: ConnectionStatus
  activeRoom: Room | null
  /** all below are keyed by room code */
  messages: Record<string, Message[]>
  historyStatus: Record<string, 'loading' | 'ready' | 'error'>
  historyError: Record<string, string>
  members: Record<string, Member[]>
  typing: Record<string, TypingUser[]>
  polls: Record<string, Poll[]>
  games: Record<string, GameSession | null>
  replyTo: Message | null
  editing: Message | null

  setConnection: (c: ConnectionStatus) => void
  setActiveRoom: (room: Room | null) => void
  setMessages: (code: string, m: Message[]) => void
  upsertMessage: (m: Message) => void
  patchMessage: (code: string, id: string, patch: Partial<Message>) => void
  removeMessage: (code: string, id: string) => void
  addNotice: (code: string, text: string) => void
  setHistoryStatus: (code: string, s: 'loading' | 'ready' | 'error', err?: string) => void
  setMembers: (code: string, m: Member[]) => void
  setTyping: (code: string, users: TypingUser[]) => void
  upsertPoll: (p: Poll) => void
  setGame: (code: string, g: GameSession | null) => void
  setReplyTo: (m: Message | null) => void
  setEditing: (m: Message | null) => void
}

let noticeSeq = 0

export const useChatStore = create<ChatState>((set) => ({
  connection: 'disconnected',
  activeRoom: null,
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
  setActiveRoom: (activeRoom) => set({ activeRoom, replyTo: null, editing: null }),
  setMessages: (code, m) =>
    set((s) => {
      // keep local notices (joined/left/poll) across history reloads
      const notices = (s.messages[code] ?? []).filter((x) => x.id.startsWith('local-'))
      const merged = [...m, ...notices].sort((a, b) => +new Date(a.timestamp) - +new Date(b.timestamp))
      return { messages: { ...s.messages, [code]: merged } }
    }),
  upsertMessage: (m) =>
    set((s) => {
      const list = s.messages[m.roomCode] ?? []
      const i = list.findIndex((x) => x.id === m.id)
      return { messages: { ...s.messages, [m.roomCode]: i >= 0 ? list.map((x, j) => (j === i ? m : x)) : [...list, m] } }
    }),
  patchMessage: (code, id, patch) =>
    set((s) => ({ messages: { ...s.messages, [code]: (s.messages[code] ?? []).map((m) => (m.id === id ? { ...m, ...patch } : m)) } })),
  removeMessage: (code, id) => set((s) => ({ messages: { ...s.messages, [code]: (s.messages[code] ?? []).filter((m) => m.id !== id) } })),
  addNotice: (code, text) =>
    set((s) => {
      const m: Message = {
        id: `local-${Date.now()}-${noticeSeq++}`,
        roomCode: code,
        type: 'system',
        senderId: '',
        senderUsername: '',
        content: text,
        timestamp: new Date().toISOString(),
        reactions: {},
      }
      return { messages: { ...s.messages, [code]: [...(s.messages[code] ?? []), m] } }
    }),
  setHistoryStatus: (code, status, err) =>
    set((s) => ({ historyStatus: { ...s.historyStatus, [code]: status }, historyError: { ...s.historyError, [code]: err ?? '' } })),
  setMembers: (code, m) => set((s) => ({ members: { ...s.members, [code]: m } })),
  setTyping: (code, users) => set((s) => ({ typing: { ...s.typing, [code]: users } })),
  upsertPoll: (p) =>
    set((s) => {
      const list = s.polls[p.roomCode] ?? []
      const i = list.findIndex((x) => x.id === p.id)
      return { polls: { ...s.polls, [p.roomCode]: i >= 0 ? list.map((x, j) => (j === i ? p : x)) : [...list, p] } }
    }),
  setGame: (code, g) => set((s) => ({ games: { ...s.games, [code]: g } })),
  setReplyTo: (replyTo) => set({ replyTo, editing: null }),
  setEditing: (editing) => set({ editing, replyTo: null }),
}))
