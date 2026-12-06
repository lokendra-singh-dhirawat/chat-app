import { useEffect } from 'react'
import { toast } from 'sonner'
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
  const token = useAuthStore((s) => s.token)
  const userId = user?.id

  useEffect(() => {
    if (!user) return
    const socket = getSocket()
    const chat = () => useChatStore.getState()

    const onConnect = () => {
      const currentToken = useAuthStore.getState().token
      const rejoinByUsername = () => {
        socket.emit(E.emit.identify, { username: user.username }, (res: any) => {
          if (res?.success && res.data?.token) {
            useAuthStore.getState().setSession({ ...user, id: res.data.user.id }, res.data.token)
            chat().setConnection('connected')
          } else {
            useAuthStore.getState().logout()
          }
        })
      }

      if (currentToken) {
        socket.emit(E.emit.identify, { token: currentToken }, (res: any) => {
          if (res?.success) {
            chat().setConnection('connected')
          } else {
            // Backend restarted and cleared in-memory users; re-register seamlessly
            rejoinByUsername()
          }
        })
      } else {
        rejoinByUsername()
      }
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
      const roomKey = String(p.roomCode ?? p.roomId ?? chat().activeRoomId)
      chat().removeMessage(roomKey, String(p.messageId ?? p.id))
    }
    const onMessageReaction = (p: any) => {
      const roomKey = String(p.roomCode ?? p.roomId ?? chat().activeRoomId)
      const messageId = String(p.messageId ?? '')
      const existing = (chat().messages[roomKey] ?? []).find((m) => m.id === messageId)
      if (existing && p.reactions) {
        chat().upsertMessage({ ...existing, reactions: p.reactions })
      }
    }
    const onUserJoined = (p: any) => {
      if (!p?.roomCode || !p?.user) return
      const me = useAuthStore.getState().user?.id
      if (p.user.id === me) return
      chat().upsertMessage({
        id: `sys-join-${p.user.id}-${Date.now()}`,
        roomId: String(p.roomCode),
        type: 'system',
        userId: 'system',
        username: 'System',
        avatar: '✨',
        content: `${p.user.username} ${p.reconnected ? 'reconnected' : 'joined the room'}`,
        createdAt: new Date().toISOString(),
        reactions: {},
      })
    }
    const onUserLeft = (p: any) => {
      if (!p?.roomCode || !p?.username) return
      const verb =
        p.reason === 'removed' ? 'was removed from the room' : p.reason === 'disconnected' ? 'disconnected' : 'left the room'
      chat().upsertMessage({
        id: `sys-left-${p.userId ?? p.username}-${Date.now()}`,
        roomId: String(p.roomCode),
        type: 'system',
        userId: 'system',
        username: 'System',
        avatar: '👋',
        content: `${p.username} ${verb}`,
        createdAt: new Date().toISOString(),
        reactions: {},
      })
    }
    const onMembers = (p: any) => {
      const roomKey = String(p.roomCode ?? p.roomId ?? chat().activeRoomId)
      const list = (Array.isArray(p) ? p : p.members ?? []) as any[]
      const adminId = p.adminId ?? chat().activeRoom?.adminId
      chat().setMembers(roomKey, list.map((m) => normalizeMember(m, adminId)))
    }
    const onTyping = (p: any) => {
      const roomKey = String(p.roomCode ?? p.roomId ?? chat().activeRoomId)
      const me = useAuthStore.getState().user?.id
      const rawUsers = (p.typingUsers ?? p.users ?? []) as any[]
      const users = rawUsers
        .map((u) => ({ id: String(u.userId ?? u.id ?? u), username: String(u.username ?? u.name ?? '') }))
        .filter((u) => u.id !== me && u.username)
      chat().setTyping(roomKey, users)
    }
    const onPoll = (p: any) => chat().upsertPoll(normalizePoll(pick(p, 'poll'), useAuthStore.getState().user?.id))
    const onGame = (p: any) => {
      const g = pick(p, 'game')
      if (!g) return
      const state = normalizeGame(g)
      chat().setGame(state.roomId, state)
    }
    const onError = (p: any) => {
      if (p?.code === 'REMOVED_FROM_ROOM') {
        toast.error(p.message || 'You were removed from the room')
        chat().setActiveRoom(null)
      }
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.io.on('reconnect_attempt', onReconnectAttempt)
    socket.on(E.on.message, onMessage)
    socket.on(E.on.messageUpdated, onMessageUpdated)
    socket.on(E.on.messageDeleted, onMessageDeleted)
    socket.on(E.on.messageReaction, onMessageReaction)
    socket.on(E.on.userJoined, onUserJoined)
    socket.on(E.on.userLeft, onUserLeft)
    socket.on(E.on.members, onMembers)
    socket.on(E.on.typing, onTyping)
    socket.on(E.on.pollCreated, onPoll)
    socket.on(E.on.pollUpdated, onPoll)
    socket.on(E.on.gameStarted, onGame)
    socket.on(E.on.gameUpdated, onGame)
    socket.on(E.on.error, onError)

    chat().setConnection('connecting')
    socket.connect()

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.io.off('reconnect_attempt', onReconnectAttempt)
      socket.off(E.on.message, onMessage)
      socket.off(E.on.messageUpdated, onMessageUpdated)
      socket.off(E.on.messageDeleted, onMessageDeleted)
      socket.off(E.on.messageReaction, onMessageReaction)
      socket.off(E.on.userJoined, onUserJoined)
      socket.off(E.on.userLeft, onUserLeft)
      socket.off(E.on.members, onMembers)
      socket.off(E.on.typing, onTyping)
      socket.off(E.on.pollCreated, onPoll)
      socket.off(E.on.pollUpdated, onPoll)
      socket.off(E.on.gameStarted, onGame)
      socket.off(E.on.gameUpdated, onGame)
      socket.off(E.on.error, onError)
      disconnectSocket()
      chat().setConnection('disconnected')
    }
    // reconnect only if the identity or token changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, token])
}
