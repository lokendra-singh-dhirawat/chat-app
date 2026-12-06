import { useEffect } from 'react'
import { getSocket, disconnectSocket, SOCKET_EVENTS as E } from '@/services/socket'
import { normalizeMessage } from '@/services/message.service'
import { normalizeMember } from '@/services/room.service'
import { normalizePoll } from '@/services/poll.service'
import { normalizeGame } from '@/services/game.service'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import { playPing } from '@/lib/sound'

const pick = (p: any, k: string) => (p && typeof p === 'object' && k in p ? p[k] : p)

/**
 * Owns the ONE socket connection for the signed-in user. Mount once (ChatPage).
 * Registers every listener on connect and removes them all on unmount.
 */
export function useSocket() {
  const user = useAuthStore((s) => s.user)
  const userId = user?.id

  useEffect(() => {
    if (!user) return
    const socket = getSocket()
    const chat = () => useChatStore.getState()

    const onConnect = () => {
      // identify first so the server knows who we are before any room join fires
      socket.emit(E.emit.identify, { userId: user.id, username: user.username, avatar: user.avatar })
      chat().setConnection('connected')
    }
    const onDisconnect = (reason: string) => {
      chat().setConnection(reason === 'io client disconnect' ? 'disconnected' : 'reconnecting')
    }
    const onConnectError = () => chat().setConnection(socket.active ? 'reconnecting' : 'disconnected')
    const onReconnectAttempt = () => chat().setConnection('reconnecting')

    const onMessage = (p: any) => {
      const m = normalizeMessage(pick(p, 'message'))
      chat().upsertMessage(m)
      const { soundEnabled, user: me } = useAuthStore.getState()
      if (soundEnabled && m.type === 'user' && m.userId !== me?.id) playPing()
    }
    const onMessageUpdated = (p: any) => chat().upsertMessage(normalizeMessage(pick(p, 'message')))
    const onMessageDeleted = (p: any) => {
      const roomId = String(p.roomId ?? chat().activeRoomId)
      chat().removeMessage(roomId, String(p.messageId ?? p.id))
    }
    const onMembers = (p: any) => {
      const roomId = String(p.roomId ?? chat().activeRoomId)
      const list = (Array.isArray(p) ? p : p.members ?? []) as any[]
      chat().setMembers(roomId, list.map((m) => normalizeMember(m, chat().activeRoom?.adminId)))
    }
    const onTyping = (p: any) => {
      const roomId = String(p.roomId ?? chat().activeRoomId)
      const me = useAuthStore.getState().user?.id
      const users = ((p.users ?? []) as any[])
        .map((u) => ({ id: String(u.id ?? u.userId ?? u), username: String(u.username ?? u.name ?? '') }))
        .filter((u) => u.id !== me && u.username)
      chat().setTyping(roomId, users)
    }
    const onPoll = (p: any) => chat().upsertPoll(normalizePoll(pick(p, 'poll'), useAuthStore.getState().user?.id))
    const onGame = (p: any) => {
      const g = pick(p, 'game')
      if (!g) return
      const state = normalizeGame(g)
      chat().setGame(state.roomId, state)
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.io.on('reconnect_attempt', onReconnectAttempt)
    socket.on(E.on.message, onMessage)
    socket.on(E.on.system, onMessage)
    socket.on(E.on.messageUpdated, onMessageUpdated)
    socket.on(E.on.messageDeleted, onMessageDeleted)
    socket.on(E.on.members, onMembers)
    socket.on(E.on.typing, onTyping)
    socket.on(E.on.pollCreated, onPoll)
    socket.on(E.on.pollUpdated, onPoll)
    socket.on(E.on.gameState, onGame)

    chat().setConnection('connecting')
    socket.connect()

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.io.off('reconnect_attempt', onReconnectAttempt)
      socket.off(E.on.message, onMessage)
      socket.off(E.on.system, onMessage)
      socket.off(E.on.messageUpdated, onMessageUpdated)
      socket.off(E.on.messageDeleted, onMessageDeleted)
      socket.off(E.on.members, onMembers)
      socket.off(E.on.typing, onTyping)
      socket.off(E.on.pollCreated, onPoll)
      socket.off(E.on.pollUpdated, onPoll)
      socket.off(E.on.gameState, onGame)
      disconnectSocket()
      chat().setConnection('disconnected')
    }
    // reconnect only if the identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])
}
