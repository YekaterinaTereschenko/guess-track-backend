import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    MessageBody,
    ConnectedSocket,
    OnGatewayDisconnect,
} from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'
import { RoomsService } from './rooms.service.js'

@WebSocketGateway({ cors: { origin: 'http://localhost:5173' } })
export class RoomsGateway implements OnGatewayDisconnect {
    @WebSocketServer()
    server!: Server

    constructor(private readonly roomsService: RoomsService) { }

    @SubscribeMessage('room:create')
    handleCreate(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: { nickname: string }
    ) {
        const room = this.roomsService.createRoom(client.id, payload.nickname)

        void client.join(room.code)
        this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))

        return { ok: true, code: room.code }
    }

    @SubscribeMessage('room:join')
    handleJoin(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: { code: string; nickname: string }
    ) {
        try {
            const room = this.roomsService.joinRoom(payload.code, client.id, payload.nickname)

            void client.join(room.code)
            this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))

            return { ok: true, code: room.code }
        }
        catch (error) {
            return { ok: false, error: (error as Error).message }
        }
    }

    handleDisconnect(client: Socket) {
        const room = this.roomsService.leaveRoom(client.id)
        if (room) this.server.to(room.code).emit('room:updated', this.roomsService.toPublicRoom(room))
    }
}
