import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ChatModule } from './chat/chat.module.js';
import { RoomsModule } from './rooms/rooms.module.js';
import { GameModule } from './game/game.module.js';

@Module({
  imports: [ChatModule, RoomsModule, GameModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
