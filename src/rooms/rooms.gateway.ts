import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'
import { RoomsService } from './rooms.service.js'
import { SessionsService } from './sessions.service.js'
import { CLIENT_URL } from '../config.js'

@WebSocketGateway({ cors: { origin: CLIENT_URL } })
export class RoomsGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server

  constructor(
    private readonly roomsService: RoomsService,
    private readonly sessionsService: SessionsService,
  ) { }

  afterInit(server: Server) {
    server.use((socket, next) => {
      const session = this.sessionsService.getOrCreate(socket.handshake.auth?.sessionId)
      socket.data.sessionId = session.sessionId
      socket.data.playerId = session.playerId
      next()
    })
  }

  handleConnection(client: Socket) {
    client.emit('session', {
      sessionId: client.data.sessionId,
      playerId: client.data.playerId,
    })
  }

  @SubscribeMessage('room:create')
  handleCreate(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { nickname: string },
  ) {
    try {
      const room = this.roomsService.createRoom(client.data.playerId, payload.nickname)

      void client.join(room.code)
      this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))

      return { ok: true, code: room.code }
    } catch (error) {
      return { ok: false, error: (error as Error).message }
    }
  }

  @SubscribeMessage('room:join')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { code: string; nickname: string },
  ) {
    try {
      const room = this.roomsService.joinRoom(payload.code, client.data.playerId, payload.nickname)

      void client.join(room.code)
      this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))

      return { ok: true, code: room.code }
    } catch (error) {
      return { ok: false, error: (error as Error).message }
    }
  }

  @SubscribeMessage('room:leave')
  handleLeave(@ConnectedSocket() client: Socket) {
    const current = this.roomsService.findRoomByPlayer(client.data.playerId)
    if (!current) return { ok: true }

    const code = current.code
    void client.leave(code)

    const room = this.roomsService.leaveRoom(client.data.playerId)
    if (room) this.server.to(code).emit('room:updated', this.roomsService.toPublicRoom(room))

    return { ok: true }
  }

  handleDisconnect(client: Socket) {
    const room = this.roomsService.leaveRoom(client.data.playerId)
    if (room) this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))
  }
}
