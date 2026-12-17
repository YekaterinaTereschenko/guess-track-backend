import { Module } from '@nestjs/common';
import { RoomsModule } from './rooms/rooms.module.js';
import { GameModule } from './game/game.module.js';

@Module({
  imports: [RoomsModule, GameModule],
})
export class AppModule {}
