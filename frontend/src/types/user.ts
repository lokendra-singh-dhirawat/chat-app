export interface User {
  id: string
  username: string
  avatar: string
}

export interface Member extends User {
  isAdmin: boolean
  status: 'online' | 'away' | 'offline'
}
