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

export async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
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
    const msg =
      (data && typeof data === 'object' && ('message' in data || 'error' in data)
        ? String((data as Record<string, unknown>).message ?? (data as Record<string, unknown>).error)
        : null) ?? `Request failed (${res.status})`
    throw new ApiError(msg, res.status)
  }
  return data as T
}

/** Backend envelopes vary ({data}, {room}, bare); unwrap defensively in one place. */
export function unwrap<T = any>(payload: any, ...keys: string[]): T {
  if (payload && typeof payload === 'object') {
    for (const k of [...keys, 'data']) if (k in payload) return payload[k] as T
  }
  return payload as T
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')
