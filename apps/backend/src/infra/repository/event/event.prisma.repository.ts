import type { PrismaClient } from '../../../../generated/client/client.js';
import type { Event } from '../../../domain/event/event.entity.js';
import type { EventRepository } from '../../../domain/event/event.repository.js';
import {
  CapacityBelowOccupiedError,
  EventNotFoundError,
} from '../../../domain/event/errors.js';
import {
  activePrismaClient,
  requirePrismaTransaction,
} from '../../persistence/prisma-transaction-context.js';
import { toDomain, toPersistence } from './event.mapper.js';

export class EventPrismaRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Event | null> {
    const row = await activePrismaClient(this.prisma).event.findUnique({
      where: { id },
    });
    return row ? toDomain(row) : null;
  }

  async findByIdForUpdate(
    id: string,
    ownerId: string,
  ): Promise<Event | null> {
    const client = requirePrismaTransaction();
    await client.$queryRaw`
      SELECT "id"
      FROM "events"
      WHERE "id"::text = ${id}
        AND "owner_id"::text = ${ownerId}
      FOR UPDATE
    `;

    const row = await client.event.findUnique({
      where: { id, ownerId },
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

  async update(event: Event): Promise<void> {
    const result = await activePrismaClient(this.prisma).event.updateMany({
      where: {
        id: event.id,
        ownerId: event.ownerId,
        occupiedSeats: { lte: event.capacity },
      },
      data: {
        name: event.name,
        startsAt: event.startsAt,
        location: event.location,
        capacity: event.capacity,
        priceCents: event.priceCents,
        status: event.status,
        updatedAt: event.updatedAt,
      },
    });
    if (result.count === 1) return;

    const current = await activePrismaClient(this.prisma).event.findUnique({
      where: { id: event.id, ownerId: event.ownerId },
    });
    if (!current) throw new EventNotFoundError();

    throw new CapacityBelowOccupiedError(current.occupiedSeats);
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).event.deleteMany({
      where: { id },
    });
  }
}
