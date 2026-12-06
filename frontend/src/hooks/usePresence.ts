import { useCallback, useEffect, useRef } from 'react'
import { getSocket, SOCKET_EVENTS as E } from '@/services/socket'
import { useChatStore } from '@/store/chatStore'

const EMPTY: never[] = []

export function usePresence(roomCode: string | null) {
  const members = useChatStore((s) => (roomCode ? s.members[roomCode] : undefined)) ?? EMPTY
  const typing = useChatStore((s) => (roomCode ? s.typing[roomCode] : undefined)) ?? EMPTY
  return { members, typing }
}

/** Debounced typing emitter for the composer (fire-and-forget; the server never echoes it back). */
export function useTypingEmitter(roomCode: string | null) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const active = useRef(false)

  const emit = useCallback(
    (ev: string) => {
      const s = getSocket()
      if (roomCode && s.connected) s.emit(ev, { roomCode })
    },
    [roomCode],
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
