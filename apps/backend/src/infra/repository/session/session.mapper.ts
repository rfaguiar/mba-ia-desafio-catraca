import { Session } from '../../../domain/session/session.entity.js';

type SessionRow = {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
};

export function toDomain(row: SessionRow): Session {
  return Session.restore(row);
}

export function toPersistence(session: Session): SessionRow {
  return {
    id: session.id,
    userId: session.userId,
    tokenHash: session.tokenHash,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
    revokedAt: session.revokedAt,
  };
}
