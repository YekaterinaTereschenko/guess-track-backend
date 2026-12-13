import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: 'http://localhost:5173' } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`Подключился: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Отключился: ${client.id}`);
  }

  @SubscribeMessage('message')
  handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sender: string; text: string },
  ) {
    const msg = {
      id: Date.now(),
      sender: payload.sender || client.id,
      text: payload.text,
      time: new Date().toISOString(),
    };

    this.server.emit('message', msg);
  }
}
