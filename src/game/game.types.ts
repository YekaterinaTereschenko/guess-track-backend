import type { Question } from './build-questions.js'

export interface PlayerScore {
  score: number
  correct: number
  streak: number
}

export interface GameState {
  questions: Question[]
  round: number
  roundEndsAt: number
  answers: Record<string, number | null>
  roundPoints: Record<string, number>
  scores: Record<string, PlayerScore>
}
