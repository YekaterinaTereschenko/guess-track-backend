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

  private getFreeAvatar(room: Room): number {
    const taken = room.players.map((player) => player.avatar)

    for (let avatar = 0; avatar < MAX_PLAYERS; avatar++) {
      if (!taken.includes(avatar)) return avatar
    }

    throw new Error('Комната заполнена')
  }

  createRoom(playerId: string, nickname: string): Room {
    if (this.findRoomByPlayer(playerId)) {
      throw new Error('Вы уже в комнате')
    }
    const room: Room = {
      code: this.generateCode(),
      hostId: playerId,
      players: [{ id: playerId, nickname, avatar: 0 }],
      status: 'lobby',
    }
    this.rooms.set(room.code, room)
    return room
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code)
  }

  findRoomByPlayer(playerId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.players.some((player) => player.id === playerId)) {
        return room
      }
    }
    return undefined
  }

  toPublicRoom(room: Room): PublicRoom {
    const { game: _game, ...publicRoom } = room
    return publicRoom
  }

  joinRoom(code: string, playerId: string, nickname: string): Room {
    if (this.findRoomByPlayer(playerId)) {
      throw new Error('Вы уже в комнате')
    }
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

    room.players.push({ id: playerId, nickname, avatar: this.getFreeAvatar(room) })
    return room
  }

  leaveRoom(playerId: string): Room | null {
    const room = this.findRoomByPlayer(playerId)
    if (!room) return null

    room.players = room.players.filter((player) => player.id !== playerId)

    if (room.players.length === 0) {
      this.rooms.delete(room.code)
      return null
    }

    if (room.hostId === playerId) {
      room.hostId = room.players[0].id
    }

    return room
  }
}
