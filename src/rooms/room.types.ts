import type { GameState } from '../game/game.types.js'

export interface Player {
  id: string
  nickname: string
}

export type RoomStatus = 'lobby' | 'playing' | 'result' | 'finished'

export interface Room {
  code: string
  hostId: string
  players: Player[]
  status: RoomStatus
  game?: GameState
}

export type PublicRoom = Omit<Room, 'game'>

export const MAX_PLAYERS = 4