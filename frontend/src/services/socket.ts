import { io, type Socket } from 'socket.io-client'
import { SOCKET_URL } from './api'
import { useAuthStore } from '@/store/authStore'

/** Event names — copied from the backend's SOCKET_EVENTS.md. */
export const SOCKET_EVENTS = {
  emit: {
    joinRoom: 'room:join',
    leaveRoom: 'room:leave',
    sendMessage: 'message:send',
    editMessage: 'message:edit',
    deleteMessage: 'message:delete',
    react: 'message:react',
    typingStart: 'typing:start',
    typingStop: 'typing:stop',
    createPoll: 'poll:create',
    vote: 'poll:vote',
    gameStart: 'game:start',
    gameAction: 'game:action',
  },
  on: {
    userJoined: 'user:joined',
    userLeft: 'user:left',
    members: 'room:members',
    message: 'message:new',
    messageUpdated: 'message:updated',
    messageDeleted: 'message:deleted',
    reaction: 'message:reaction',
    typing: 'typing:update',
    pollCreated: 'poll:created',
    pollUpdated: 'poll:updated',
    gameStarted: 'game:started',
    gameUpdated: 'game:updated',
    error: 'error',
  },
} as const

let socket: Socket | null = null

/** Single shared connection. The session token travels in the handshake (re-read on every reconnect). */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
      auth: (cb) => cb({ token: useAuthStore.getState().token }),
    })
  }
  return socket
}

export function disconnectSocket() {
  socket?.removeAllListeners()
  socket?.io.removeAllListeners()
  socket?.disconnect()
  socket = null
}

export class SocketError extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.code = code
  }
}

/** Emit with the backend's ack: `{success:true,data}` | `{success:false,error}`. Never fakes success. */
export function emitAck<T = any>(event: string, payload?: unknown, timeoutMs = 8000): Promise<T> {
  const s = getSocket()
  return new Promise((resolve, reject) => {
    if (!s.connected) return reject(new SocketError('Not connected to the server'))
    s.timeout(timeoutMs).emit(event, payload, (err: Error | null, res: any) => {
      if (err) return reject(new SocketError('The server did not respond in time'))
      if (res?.success === false) return reject(new SocketError(res.error?.message ?? 'Request rejected', res.error?.code))
      resolve(res?.data as T)
    })
  })
}
