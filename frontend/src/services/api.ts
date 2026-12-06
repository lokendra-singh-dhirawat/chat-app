import { useAuthStore } from '@/store/authStore'

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api'
export const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL as string | undefined) ?? 'http://localhost:4000'

export class ApiError extends Error {
  status: number
  code?: string
  /** true when the server could not be reached at all */
  network: boolean
  constructor(message: string, status = 0, code?: string, network = false) {
    super(message)
    this.status = status
    this.code = code
    this.network = network
  }
}

/**
 * Backend envelope: { success: true, data, message } | { success: false, error: { code, message } }.
 * Returns `data`. A 401 on an authenticated call means the session is gone (the backend keeps users in
 * memory, so a server restart invalidates tokens) → sign out.
 */
export async function request<T>(path: string, init: RequestInit & { json?: unknown; auth?: boolean } = {}): Promise<T> {
  const { json, headers, auth = true, ...rest } = init
  const token = useAuthStore.getState().token
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    })
  } catch {
    throw new ApiError('Cannot reach the VibeChat server. Is the backend running?', 0, 'NETWORK', true)
  }
  let body: any = null
  try {
    body = await res.json()
  } catch {
    /* non-JSON body */
  }
  if (!res.ok || body?.success === false) {
    const err = new ApiError(body?.error?.message ?? `Request failed (${res.status})`, res.status, body?.error?.code)
    if (res.status === 401 && auth) useAuthStore.getState().logout('Your session expired. Please join again.')
    throw err
  }
  return body.data as T
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')
