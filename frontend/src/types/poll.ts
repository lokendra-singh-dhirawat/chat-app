export interface PollOption {
  id: string
  text: string
  votes: number
}

export interface Poll {
  id: string
  roomId: string
  question: string
  options: PollOption[]
  createdBy?: string
  createdAt: string
  /** option id the current user voted for, if known */
  myVote?: string | null
}
