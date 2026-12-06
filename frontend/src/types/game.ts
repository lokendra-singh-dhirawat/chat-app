export type GameType = 'truth-or-dare' | 'trivia'

export interface TriviaLastRoundResult {
  round: number
  question: string
  correctOptionIndex: number
  correctAnswer: string
  playerAnswers: Record<
    string,
    {
      username: string
      optionIndex: number
      isCorrect: boolean
    }
  >
}

export interface GameState {
  id: string
  roomId: string
  type: GameType
  status: 'active' | 'finished'
  startedBy?: string
  players: { id: string; username: string; avatar?: string }[]
  currentPlayerId?: string | null
  /** truth-or-dare */
  choice?: 'truth' | 'dare' | null
  prompt?: string | null
  turnNumber?: number
  completedTurns?: number
  skippedTurns?: number
  /** trivia */
  question?: { text: string; options: string[] } | null
  questionIndex?: number
  totalQuestions?: number
  answeredUserIds?: string[]
  lastRoundResult?: TriviaLastRoundResult | null
  /** epoch ms when the current question closes, if the backend supports it */
  deadline?: number | null
  /** index of correct answer, only present once revealed */
  correctIndex?: number | null
  scores: Record<string, number>
}
