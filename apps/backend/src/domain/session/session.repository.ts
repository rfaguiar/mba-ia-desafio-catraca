import type { Session } from './session.entity.js';

export interface SessionRepository {
  findById(id: string): Promise<Session | null>;
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  save(session: Session): Promise<void>;
  revoke(id: string, revokedAt: Date): Promise<boolean>;
  delete(id: string): Promise<void>;
}
