import { io, type Socket } from 'socket.io-client'
import { useAuthStore } from '@/store/authStore'
import { SOCKET_URL } from './api'

export const SOCKET_EVENTS = {
  emit: {
    identify: 'user:join',
    joinRoom: 'room:join',
    leaveRoom: 'room:leave',
    sendMessage: 'message:send',
    editMessage: 'message:edit',
    deleteMessage: 'message:delete',
    react: 'message:react',
    typingStart: 'typing:start',
    typingStop: 'typing:stop',
    vote: 'poll:vote',
    createPoll: 'poll:create',
    gameStart: 'game:start',
    gameAction: 'game:action',
    gameEnd: 'game:action',
  },
  on: {
    userJoined: 'user:joined',
    userLeft: 'user:left',
    message: 'message:new',
    messageUpdated: 'message:updated',
    messageDeleted: 'message:deleted',
    messageReaction: 'message:reaction',
    members: 'room:members',
    typing: 'typing:update',
    pollCreated: 'poll:created',
    pollUpdated: 'poll:updated',
    gameStarted: 'game:started',
    gameUpdated: 'game:updated',
    error: 'error',
  },
} as const

let socket: Socket | null = null

/** Single shared connection for the whole app. */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
      transports: ['websocket', 'polling'],
      auth: (cb) => {
        const token = useAuthStore.getState().token
        cb(token ? { token } : {})
      },
    })
  }
  return socket
}

export function disconnectSocket() {
  socket?.removeAllListeners()
  socket?.disconnect()
  socket = null
}

/** Emit with an acknowledgement. Rejects on timeout or `{success:false}` / `{error}` acks — never fakes success. */
export function emitAck<T = any>(event: string, payload?: unknown, timeoutMs = 8000): Promise<T> {
  const s = getSocket()
  return new Promise((resolve, reject) => {
    if (!s.connected) return reject(new Error('Not connected to the server'))
    s.timeout(timeoutMs).emit(event, payload, (err: Error | null, res: any) => {
      if (err) return reject(new Error('Server did not respond in time'))
      if (res && typeof res === 'object' && (res.ok === false || res.error || res.success === false)) {
        return reject(new Error(String(res.error?.message ?? res.error ?? res.message ?? 'Request rejected')))
      }
      resolve(res as T)
    })
  })
}
