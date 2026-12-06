/** Session user. `avatar` is a client-side choice — the backend has no avatar field. */
export interface User {
  id: string
  username: string
  avatar: string
}

/** Shape of `members[]` from room:members / room REST responses. */
export interface Member {
  id: string
  username: string
  isOnline: boolean
  isAdmin: boolean
}
