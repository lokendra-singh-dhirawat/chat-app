import { useCallback, useEffect, useRef } from 'react'
import { getSocket, SOCKET_EVENTS as E } from '@/services/socket'
import { useChatStore } from '@/store/chatStore'
import { useAuthStore } from '@/store/authStore'

const EMPTY: never[] = []

export function usePresence(roomId: string | null) {
  const members = useChatStore((s) => (roomId ? s.members[roomId] : undefined)) ?? EMPTY
  const typing = useChatStore((s) => (roomId ? s.typing[roomId] : undefined)) ?? EMPTY
  return { members, typing }
}

/** Debounced typing emitter for the composer. */
export function useTypingEmitter(roomId: string | null) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const active = useRef(false)

  const emit = useCallback(
    (ev: string) => {
      const u = useAuthStore.getState().user
      if (roomId && u && getSocket().connected) getSocket().emit(ev, { roomId, userId: u.id, username: u.username })
    },
    [roomId],
  )

  const stop = useCallback(() => {
    clearTimeout(timer.current)
    if (active.current) {
      active.current = false
      emit(E.emit.typingStop)
    }
  }, [emit])

  const ping = useCallback(() => {
    if (!active.current) {
      active.current = true
      emit(E.emit.typingStart)
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(stop, 2500)
  }, [emit, stop])

  useEffect(() => stop, [stop])
  return { ping, stop }
}
