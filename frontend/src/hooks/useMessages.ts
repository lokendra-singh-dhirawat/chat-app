import { useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import { messageService, normalizeMessage } from '@/services/message.service'
import { normalizeMembers, normalizeRoom } from '@/services/room.service'
import { errorMessage } from '@/services/api'
import { emitAck, getSocket, SocketError, SOCKET_EVENTS as E } from '@/services/socket'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'

const EMPTY: never[] = []
const GONE = ['ROOM_NOT_FOUND', 'NOT_A_ROOM_MEMBER']

/**
 * Attaches the socket to the room (`room:join` also returns members + the latest 50 messages).
 * Re-runs on room change and whenever the socket reconnects.
 */
export function useMessages(roomCode: string | null) {
  const messages = useChatStore((s) => (roomCode ? s.messages[roomCode] : undefined)) ?? EMPTY
  const status = useChatStore((s) => (roomCode ? s.historyStatus[roomCode] : undefined))
  const error = useChatStore((s) => (roomCode ? s.historyError[roomCode] : ''))
  const isConnected = useChatStore((s) => s.connection === 'connected')

  const load = useCallback(async () => {
    if (!roomCode) return
    const st = useChatStore.getState()
    if (!st.messages[roomCode]) st.setHistoryStatus(roomCode, 'loading')
    try {
      const d = await emitAck<{ room: any; members: any; messages: any[] }>(E.emit.joinRoom, { roomCode })
      if (useChatStore.getState().activeRoom?.code !== roomCode) return // user moved on
      const { members } = normalizeMembers(d.members)
      st.setMessages(roomCode, d.messages.map(normalizeMessage))
      st.setMembers(roomCode, members)
      st.setActiveRoom(normalizeRoom(d.room))
      st.setHistoryStatus(roomCode, 'ready')
    } catch (e) {
      const code = e instanceof SocketError ? e.code : undefined
      if (code && GONE.includes(code)) {
        // room no longer exists (e.g. server restarted) → drop it from recents
        useAuthStore.getState().forgetRoom(roomCode)
        st.setActiveRoom(null)
        toast.error(errorMessage(e))
      } else {
        st.setHistoryStatus(roomCode, 'error', errorMessage(e))
      }
    }
  }, [roomCode])

  useEffect(() => {
    if (roomCode && isConnected && getSocket().connected) void load()
  }, [roomCode, load, isConnected])

  const send = useCallback(
    async (content: string, replyToId?: string) => {
      if (!roomCode) return
      try {
        await messageService.send(roomCode, content, replyToId)
      } catch (e) {
        toast.error(errorMessage(e))
        throw e
      }
    },
    [roomCode],
  )

  const guard = (fn: () => Promise<unknown>) => fn().catch((e) => toast.error(errorMessage(e)))

  return {
    messages,
    status,
    error,
    reload: load,
    send,
    edit: (id: string, content: string) => guard(() => messageService.edit(id, content)),
    remove: (id: string) => guard(() => messageService.remove(id)),
    react: (id: string, emoji: string) => guard(() => messageService.react(id, emoji)),
  }
}
