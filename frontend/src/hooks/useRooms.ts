import { useCallback } from 'react'
import { toast } from 'sonner'
import { roomService } from '@/services/room.service'
import { emitAck, SOCKET_EVENTS as E } from '@/services/socket'
import { errorMessage } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import type { Room, CreateRoomInput } from '@/types/room'

export function useRooms() {
  const rememberRoom = useAuthStore((s) => s.rememberRoom)
  const setActiveRoom = useChatStore((s) => s.setActiveRoom)

  const enterRoom = useCallback(
    (room: Room) => {
      rememberRoom(room)
      setActiveRoom(room)
    },
    [rememberRoom, setActiveRoom],
  )

  const createRoom = useCallback(
    async (input: CreateRoomInput) => {
      const room = await roomService.create(input)
      rememberRoom(room)
      return room
    },
    [rememberRoom],
  )

  const joinRoom = useCallback(
    async (code: string) => {
      const room = await roomService.join(code)
      enterRoom(room)
      return room
    },
    [enterRoom],
  )

  const leaveRoom = useCallback(
    async (room: Room) => {
      try {
        await emitAck(E.emit.leaveRoom, { roomCode: room.code })
      } catch (e) {
        toast.error(errorMessage(e))
        return
      }
      useAuthStore.getState().forgetRoom(room.code)
      if (useChatStore.getState().activeRoom?.code === room.code) setActiveRoom(null)
    },
    [setActiveRoom],
  )

  return { enterRoom, createRoom, joinRoom, leaveRoom }
}
