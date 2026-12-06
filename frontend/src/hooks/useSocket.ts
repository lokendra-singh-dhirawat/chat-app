import { useEffect } from 'react'
import { toast } from 'sonner'
import { getSocket, disconnectSocket, SOCKET_EVENTS as E } from '@/services/socket'
import { normalizeMessage } from '@/services/message.service'
import { normalizeMembers } from '@/services/room.service'
import { normalizePoll } from '@/services/poll.service'
import { normalizeGame } from '@/services/game.service'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import { playPing } from '@/lib/sound'

/**
 * Owns the ONE socket connection for the signed-in user. Mount once (ChatPage).
 * Auth = session token in the handshake; the server re-joins our rooms on every (re)connect.
 */
export function useSocket() {
  const userId = useAuthStore((s) => s.user?.id)

  useEffect(() => {
    if (!userId) return
    const socket = getSocket()
    const chat = () => useChatStore.getState()
    const me = () => useAuthStore.getState().user

    const onConnect = () => chat().setConnection('connected')
    const onDisconnect = (reason: string) => chat().setConnection(reason === 'io client disconnect' ? 'disconnected' : 'reconnecting')
    const onConnectError = () => chat().setConnection(socket.active ? 'reconnecting' : 'disconnected')
    const onReconnectAttempt = () => chat().setConnection('reconnecting')

    const onUserJoined = (p: any) => {
      // handshake greeting (no roomCode) and our own (re)connects produce no notice
      if (!p?.roomCode || p.reconnected || p.user?.id === me()?.id) return
      chat().addNotice(p.roomCode, `${p.user.username} joined the room`)
    }
    const onUserLeft = (p: any) => {
      if (p.reason === 'disconnected' || p.userId === me()?.id) return // presence dot covers brief disconnects
      chat().addNotice(p.roomCode, `${p.username} ${p.reason === 'removed' ? 'was removed from' : 'left'} the room`)
    }
    const onMembers = (p: any) => {
      const { members, adminId } = normalizeMembers(p)
      chat().setMembers(p.roomCode, members)
      const room = chat().activeRoom
      if (room && room.code === p.roomCode) {
        chat().setActiveRoom({ ...room, adminId, memberCount: p.totalCount, onlineCount: p.onlineCount })
      }
    }
    const onMessage = (p: any) => {
      const m = normalizeMessage(p.message)
      chat().upsertMessage(m)
      const { soundEnabled } = useAuthStore.getState()
      if (soundEnabled && m.type === 'text' && m.senderId !== me()?.id) playPing()
    }
    const onMessageUpdated = (p: any) => {
      const m = p.message
      const code = m.roomCode ?? chat().activeRoom?.code
      if (code) chat().patchMessage(code, m.id, { content: m.content, editedAt: m.editedAt })
    }
    const onMessageDeleted = (p: any) => chat().removeMessage(p.roomCode, p.messageId)
    const onReaction = (p: any) => chat().patchMessage(p.roomCode, p.messageId, { reactions: p.reactions ?? {} })
    const onTyping = (p: any) => {
      const users = ((p.typingUsers ?? []) as any[])
        .filter((u) => u.userId !== me()?.id)
        .map((u) => ({ id: u.userId, username: u.username }))
      chat().setTyping(p.roomCode, users)
    }
    const onPollCreated = (p: any) => {
      const poll = normalizePoll(p.poll)
      chat().upsertPoll(poll)
      chat().addNotice(poll.roomCode, `${poll.createdByUsername} created a new poll`)
    }
    const onPollUpdated = (p: any) => chat().upsertPoll(normalizePoll(p.poll))
    const onGame = (p: any) => {
      const g = normalizeGame(p.game)
      chat().setGame(g.roomCode, g)
    }
    // Acks already surface errors at the call site; only react to errors that arrive unsolicited.
    const onError = (p: any) => {
      if (p?.code === 'UNAUTHORIZED' || p?.code === 'USER_NOT_FOUND') {
        useAuthStore.getState().logout('Your session is no longer valid. Please join again.')
      } else if (p?.code === 'REMOVED_FROM_ROOM') {
        toast.error(p.message)
        const code = String(p.message).match(/room ([A-Z0-9]{6})/)?.[1]
        if (code) {
          useAuthStore.getState().forgetRoom(code)
          if (chat().activeRoom?.code === code) chat().setActiveRoom(null)
        }
      }
    }

    const handlers: [string, (...a: any[]) => void][] = [
      ['connect', onConnect],
      ['disconnect', onDisconnect],
      ['connect_error', onConnectError],
      [E.on.userJoined, onUserJoined],
      [E.on.userLeft, onUserLeft],
      [E.on.members, onMembers],
      [E.on.message, onMessage],
      [E.on.messageUpdated, onMessageUpdated],
      [E.on.messageDeleted, onMessageDeleted],
      [E.on.reaction, onReaction],
      [E.on.typing, onTyping],
      [E.on.pollCreated, onPollCreated],
      [E.on.pollUpdated, onPollUpdated],
      [E.on.gameStarted, onGame],
      [E.on.gameUpdated, onGame],
      [E.on.error, onError],
    ]
    handlers.forEach(([ev, fn]) => socket.on(ev, fn))
    socket.io.on('reconnect_attempt', onReconnectAttempt)

    chat().setConnection('connecting')
    socket.connect()

    return () => {
      handlers.forEach(([ev, fn]) => socket.off(ev, fn))
      socket.io.off('reconnect_attempt', onReconnectAttempt)
      disconnectSocket()
      chat().setConnection('disconnected')
    }
  }, [userId])
}
