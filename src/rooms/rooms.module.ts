import { Module } from '@nestjs/common'
import { RoomsGateway } from './rooms.gateway.js'
import { RoomsService } from './rooms.service.js'
import { SessionsService } from './sessions.service.js'

@Module({
  providers: [RoomsGateway, RoomsService, SessionsService],
  exports: [RoomsService],
})
export class RoomsModule {}
