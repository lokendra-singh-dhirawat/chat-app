export type GameType = 'truth-or-dare' | 'trivia'

export interface GameState {
  id: string
  roomId: string
  type: GameType
  status: 'active' | 'finished'
  players: { id: string; username: string; avatar?: string }[]
  currentPlayerId?: string | null
  /** truth-or-dare */
  choice?: 'truth' | 'dare' | null
  prompt?: string | null
  /** trivia */
  question?: { text: string; options: string[] } | null
  questionIndex?: number
  totalQuestions?: number
  /** epoch ms when the current question closes, if the backend supports it */
  deadline?: number | null
  /** index of correct answer, only present once revealed */
  correctIndex?: number | null
  scores: Record<string, number>
}
