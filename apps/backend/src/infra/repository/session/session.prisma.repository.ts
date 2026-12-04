import type { PrismaClient } from '../../../../generated/client/client.js';
import type { Session } from '../../../domain/session/session.entity.js';
import type { SessionRepository } from '../../../domain/session/session.repository.js';
import { activePrismaClient } from '../../persistence/prisma-transaction-context.js';
import { toDomain, toPersistence } from './session.mapper.js';

export class SessionPrismaRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Session | null> {
    const row = await activePrismaClient(this.prisma).session.findUnique({
      where: { id },
    });
    return row ? toDomain(row) : null;
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const row = await activePrismaClient(this.prisma).session.findUnique({
      where: { tokenHash },
    });
    return row ? toDomain(row) : null;
  }

  async save(session: Session): Promise<void> {
    const data = toPersistence(session);
    await activePrismaClient(this.prisma).session.upsert({
      where: { id: session.id },
      create: data,
      update: data,
    });
  }

  async revoke(id: string, revokedAt: Date): Promise<boolean> {
    const session = await this.findById(id);
    if (!session || session.revokedAt !== null) return false;
    session.revoke(revokedAt);

    const result = await activePrismaClient(this.prisma).session.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: session.revokedAt },
    });
    return result.count === 1;
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).session.deleteMany({ where: { id } });
  }
}
