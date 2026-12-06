import { useCallback } from 'react'
import { toast } from 'sonner'
import { roomService } from '@/services/room.service'
import { emitAck, SOCKET_EVENTS as E } from '@/services/socket'
import { errorMessage } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import type { Room, CreateRoomInput } from '@/types/room'

export function useRooms() {
  const user = useAuthStore((s) => s.user)
  const rememberRoom = useAuthStore((s) => s.rememberRoom)
  const setActiveRoom = useChatStore((s) => s.setActiveRoom)
  const setAvailable = useChatStore((s) => s.setAvailableRooms)

  /** Public rooms list. Endpoint support is optional — failure just hides the section. */
  const refreshAvailable = useCallback(async () => {
    if (!user) return
    try {
      setAvailable(await roomService.list(user.id))
    } catch {
      setAvailable([])
    }
  }, [user, setAvailable])

  const enterRoom = useCallback(
    (room: Room) => {
      rememberRoom(room)
      setActiveRoom(room)
    },
    [rememberRoom, setActiveRoom],
  )

  const createRoom = useCallback(
    async (input: CreateRoomInput) => {
      if (!user) throw new Error('Not signed in')
      const room = await roomService.create(input, user.id)
      rememberRoom(room)
      void refreshAvailable()
      return room
    },
    [user, rememberRoom, refreshAvailable],
  )

  const joinRoom = useCallback(
    async (code: string) => {
      if (!user) throw new Error('Not signed in')
      const room = await roomService.join(code, user.id)
      enterRoom(room)
      return room
    },
    [user, enterRoom],
  )

  const leaveRoom = useCallback(
    async (room: Room) => {
      try {
        await emitAck(E.emit.leaveRoom, { roomId: room.id, userId: user?.id })
      } catch (e) {
        toast.error(errorMessage(e))
      }
      useAuthStore.getState().forgetRoom(room.id)
      if (useChatStore.getState().activeRoomId === room.id) setActiveRoom(null)
    },
    [user, setActiveRoom],
  )

  return { refreshAvailable, enterRoom, createRoom, joinRoom, leaveRoom }
}
