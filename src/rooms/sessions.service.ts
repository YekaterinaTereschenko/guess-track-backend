import { Injectable } from '@nestjs/common'
import { randomUUID } from 'node:crypto'

export interface Session {
  sessionId: string
  playerId: string
}

@Injectable()
export class SessionsService {
  private sessions = new Map<string, Session>()

  getOrCreate(sessionId: unknown): Session {
    if (typeof sessionId === 'string') {
      const existing = this.sessions.get(sessionId)
      if (existing) return existing
    }

    const session: Session = {
      sessionId: randomUUID(),
      playerId: randomUUID(),
    }
    this.sessions.set(session.sessionId, session)
    return session
  }
}
