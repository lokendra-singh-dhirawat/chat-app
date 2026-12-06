import { useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import { messageService } from '@/services/message.service'
import { roomService } from '@/services/room.service'
import { pollService } from '@/services/poll.service'
import { errorMessage } from '@/services/api'
import { emitAck, getSocket, SOCKET_EVENTS as E } from '@/services/socket'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'

const EMPTY: never[] = []

/**
 * Joins the room over the socket and loads history. Re-runs on room change and
 * after socket reconnects (server forgets room membership when the socket drops).
 */
export function useMessages(roomId: string | null) {
  const user = useAuthStore((s) => s.user)
  const messages = useChatStore((s) => (roomId ? s.messages[roomId] : undefined)) ?? EMPTY
  const status = useChatStore((s) => (roomId ? s.historyStatus[roomId] : undefined))
  const error = useChatStore((s) => (roomId ? s.historyError[roomId] : ''))
  const isConnected = useChatStore((s) => s.connection === 'connected')

  const load = useCallback(async () => {
    if (!roomId || !user) return
    const st = useChatStore.getState()
    if (!st.messages[roomId]) st.setHistoryStatus(roomId, 'loading')
    try {
      await emitAck(E.emit.joinRoom, { roomId, userId: user.id })
      const history = await messageService.history(roomId)
      st.setMessages(roomId, history)
      st.setHistoryStatus(roomId, 'ready')
      roomService
        .members(roomId, st.activeRoom?.adminId)
        .then((m) => {
          // socket-pushed member list wins if it already arrived
          if (!useChatStore.getState().members[roomId]) useChatStore.getState().setMembers(roomId, m)
        })
        .catch(() => {})
      pollService.list(roomId, user.id).then((p) => useChatStore.getState().setPolls(roomId, p)).catch(() => {})
    } catch (e) {
      st.setHistoryStatus(roomId, 'error', errorMessage(e))
    }
  }, [roomId, user])

  useEffect(() => {
    if (!roomId) return
    if (isConnected && getSocket().connected) void load()
  }, [roomId, load, isConnected])

  const send = useCallback(
    async (content: string, replyToId?: string) => {
      if (!roomId) return
      try {
        await messageService.send(roomId, content, replyToId)
      } catch (e) {
        toast.error(errorMessage(e))
        throw e
      }
    },
    [roomId],
  )

  const guard = useCallback(
    (fn: () => Promise<unknown>) => fn().catch((e) => toast.error(errorMessage(e))),
    [],
  )

  return {
    messages,
    status,
    error,
    reload: load,
    send,
    edit: (id: string, content: string) => roomId && guard(() => messageService.edit(roomId, id, content)),
    remove: (id: string) => roomId && guard(() => messageService.remove(roomId, id)),
    react: (id: string, emoji: string) => roomId && guard(() => messageService.react(roomId, id, emoji)),
  }
}
