import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'
import { GameService, RESULT_PAUSE, ROUND_TIME } from './game.service.js'
import { RoomsService } from '../rooms/rooms.service.js'
import { CLIENT_URL } from '../config.js'

@WebSocketGateway({ cors: { origin: CLIENT_URL } })
export class GameGateway {
  @WebSocketServer()
  server!: Server

  private timers = new Map<string, ReturnType<typeof setTimeout>>()

  constructor(
    private readonly gameService: GameService,
    private readonly roomsService: RoomsService,
  ) {}

  @SubscribeMessage('game:start')
  async handleStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { code: string; genre: string; rounds: number },
  ) {
    try {
      const room = await this.gameService.startGame(
        payload.code,
        client.data.playerId,
        payload.genre,
        payload.rounds,
      )

      this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))
      this.server.to(room.code).emit('round:start', this.gameService.getPublicRound(room))
      this.startRoundTimer(room.code)

      return { ok: true }
    } catch (error) {
      return { ok: false, error: (error as Error).message }
    }
  }

  @SubscribeMessage('room:restart')
  handleRestart(@ConnectedSocket() client: Socket, @MessageBody() payload: { code: string }) {
    const room = this.gameService.restartGame(payload.code, client.data.playerId)
    if (!room) return { ok: false, error: 'Нельзя начать новую игру' }

    this.clearTimer(room.code)
    this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))
    return { ok: true }
  }

  @SubscribeMessage('answer:submit')
  handleAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { code: string; trackId: number },
  ) {
    try {
      const { room, allAnswered } = this.gameService.submitAnswer(
        payload.code,
        client.data.playerId,
        payload.trackId,
      )

      this.server.to(room.code).emit('round:answered', {
        playerIds: Object.keys(room.game!.answers),
      })

      if (allAnswered) {
        this.finishRound(room.code)
      }

      return { ok: true }
    } catch (error) {
      return { ok: false, error: (error as Error).message }
    }
  }

  private startRoundTimer(code: string) {
    this.clearTimer(code)
    this.timers.set(
      code,
      setTimeout(() => this.finishRound(code), ROUND_TIME),
    )
  }

  private clearTimer(code: string) {
    const timer = this.timers.get(code)
    if (timer) clearTimeout(timer)
    this.timers.delete(code)
  }

  private finishRound(code: string) {
    this.clearTimer(code)

    const ended = this.gameService.endRound(code)
    if (!ended) return

    this.server.to(code).emit('room:updated', this.roomsService.toPublicRoom(ended.room))
    this.server.to(code).emit('round:result', ended.result)

    this.timers.set(
      code,
      setTimeout(() => this.goToNextRound(code), RESULT_PAUSE),
    )
  }

  private goToNextRound(code: string) {
    this.clearTimer(code)

    const room = this.gameService.nextRound(code)
    if (!room) return

    this.server.to(code).emit('room:updated', this.roomsService.toPublicRoom(room))

    if (room.status === 'finished') {
      this.server.to(code).emit('game:finished', {
        scores: this.gameService.getScoreboard(room),
      })
      return
    }

    this.server.to(code).emit('round:start', this.gameService.getPublicRound(room))
    this.startRoundTimer(code)
  }
}
