export interface PollOption {
  id: string
  text: string
  votes: number
  percentage: number
  voters: string[]
}

export interface Poll {
  id: string
  roomCode: string
  question: string
  createdBy: string
  createdByUsername: string
  createdAt: string
  isClosed: boolean
  totalVotes: number
  options: PollOption[]
}
