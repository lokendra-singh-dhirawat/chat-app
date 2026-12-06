import { useAuthStore } from '@/store/authStore'

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api'
export const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL as string | undefined) ?? 'http://localhost:4000'

export class ApiError extends Error {
  status: number
  /** true when the server could not be reached at all */
  network: boolean
  constructor(message: string, status = 0, network = false) {
    super(message)
    this.status = status
    this.network = network
  }
}

let refreshPromise: Promise<string | null> | null = null

async function recoverStaleSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const state = useAuthStore.getState()
    const username = state.user?.username
    const avatar = state.user?.avatar ?? '🦊'
    if (!username) {
      state.logout()
      return null
    }

    try {
      const res = await fetch(`${API_URL}/users/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      if (!res.ok) {
        state.logout()
        return null
      }
      const body = await res.json()
      const data = body?.data ?? body
      if (data?.user?.id && data?.token) {
        state.setSession(
          {
            id: String(data.user.id),
            username: String(data.user.username ?? username),
            avatar,
          },
          String(data.token),
        )
        return String(data.token)
      }
      state.logout()
      return null
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

export async function request<T>(
  path: string,
  init: RequestInit & { json?: unknown; _retried?: boolean } = {},
): Promise<T> {
  const { json, headers, _retried, ...rest } = init
  const token = useAuthStore.getState().token
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    })
  } catch {
    throw new ApiError('Cannot reach the VibeChat server. Is the backend running?', 0, true)
  }
  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!res.ok) {
    const errCode =
      data && typeof data === 'object' && 'error' in data && typeof (data as any).error === 'object'
        ? String((data as any).error?.code ?? '')
        : ''

    // If the in-memory backend restarted, transparently re-join once with the saved username
    if (
      res.status === 401 &&
      !_retried &&
      path !== '/users/join' &&
      (errCode === 'USER_NOT_FOUND' || errCode === 'UNAUTHORIZED')
    ) {
      const newToken = await recoverStaleSession()
      if (newToken) {
        return request<T>(path, { ...init, _retried: true })
      }
    }

    let msg: string | null = null
    if (data && typeof data === 'object') {
      const rec = data as Record<string, any>
      if (rec.error && typeof rec.error === 'object' && 'message' in rec.error) {
        msg = String(rec.error.message)
      } else if (typeof rec.message === 'string') {
        msg = rec.message
      } else if (typeof rec.error === 'string') {
        msg = rec.error
      }
    }
    throw new ApiError(msg ?? `Request failed (${res.status})`, res.status)
  }
  return data as T
}

/** Unwraps VibeChat `{ success, data: { ... }, message }` envelopes defensively. */
export function unwrap<T = any>(payload: any, ...keys: string[]): T {
  let current = payload
  if (current && typeof current === 'object' && 'data' in current && current.data !== undefined) {
    current = current.data
  }
  if (current && typeof current === 'object') {
    for (const k of keys) {
      if (k in current) return current[k] as T
    }
  }
  return current as T
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')
