export type GameType = 'truth_or_dare' | 'trivia'

export interface TriviaRoundResult {
  round: number
  question: string
  correctOptionIndex: number
  correctAnswer: string
  playerAnswers: Record<string, { username: string; optionIndex: number; isCorrect: boolean }>
}

/** Mirrors the backend's PublicGameSession. */
export interface GameSession {
  id: string
  roomCode: string
  type: GameType
  status: 'active' | 'ended'
  startedBy: string
  truthOrDare?: {
    currentPlayerId: string
    currentPlayerUsername: string
    choice: 'truth' | 'dare' | null
    prompt: string | null
    turnNumber: number
    completedTurns: number
    skippedTurns: number
  }
  trivia?: {
    currentRound: number
    totalRounds: number
    currentQuestion: { id: string; question: string; options: string[]; category: string } | null
    answeredUserIds: string[]
    scores: { userId: string; username: string; score: number }[]
    lastRoundResult: TriviaRoundResult | null
  }
}
