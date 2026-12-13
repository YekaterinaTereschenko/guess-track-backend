import { Injectable } from '@nestjs/common'
import { MAX_PLAYERS, type PublicRoom, type Room } from './room.types.js'

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 4

@Injectable()
export class RoomsService {
  private rooms = new Map<string, Room>()

  private generateCode(): string {
    let code: string
    do {
      code = Array.from(
        { length: CODE_LENGTH },
        () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
      ).join('')
    } while (this.rooms.has(code))
    return code
  }

  createRoom(playerId: string, nickname: string): Room {
    const room: Room = {
      code: this.generateCode(),
      hostId: playerId,
      players: [{ id: playerId, nickname }],
      status: 'lobby',
    }
    this.rooms.set(room.code, room)
    return room
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code)
  }

  toPublicRoom(room: Room): PublicRoom {
    const { game: _game, ...publicRoom } = room
    return publicRoom
  }

  joinRoom(code: string, playerId: string, nickname: string): Room {
    const normalizedCode = code.trim().toUpperCase()
    const room = this.getRoom(normalizedCode)

    if (!room) {
      throw new Error('Комната не найдена')
    }
    if (room.players.length >= MAX_PLAYERS) {
      throw new Error('Комната заполнена')
    }
    if (room.status !== 'lobby') {
      throw new Error('Игра уже началась')
    }

    room.players.push({ id: playerId, nickname })
    return room
  }

  leaveRoom(playerId: string): Room | null {
    for (const room of this.rooms.values()) {
      const index = room.players.findIndex((player) => player.id === playerId)
      if (index === -1) continue

      room.players.splice(index, 1)

      if (room.players.length === 0) {
        this.rooms.delete(room.code)
        return null
      }

      if (room.hostId === playerId) {
        room.hostId = room.players[0].id
      }

      return room
    }

    return null
  }
}