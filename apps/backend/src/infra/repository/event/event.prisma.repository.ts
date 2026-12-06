import type { PrismaClient } from '../../../../generated/client/client.js';
import type { Event } from '../../../domain/event/event.entity.js';
import type { EventRepository } from '../../../domain/event/event.repository.js';
import { activePrismaClient } from '../../persistence/prisma-transaction-context.js';
import { toDomain, toPersistence } from './event.mapper.js';

export class EventPrismaRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Event | null> {
    const row = await activePrismaClient(this.prisma).event.findUnique({
      where: { id },
    });
    return row ? toDomain(row) : null;
  }

  async save(event: Event): Promise<void> {
    const data = toPersistence(event);
    await activePrismaClient(this.prisma).event.upsert({
      where: { id: event.id },
      create: data,
      update: data,
    });
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).event.deleteMany({
      where: { id },
    });
  }
}
