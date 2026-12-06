import type { PrismaClient } from '../../../../generated/client/client.js';
import type {
  EventQueries,
  OwnedEventReadModel,
} from '../../../domain/event/event.queries.js';
import { EventStatus } from '../../../domain/event/event-status.vo.js';
import { activePrismaClient } from '../../persistence/prisma-transaction-context.js';

export class EventPrismaQueries implements EventQueries {
  constructor(private readonly prisma: PrismaClient) {}

  async listOwned(ownerId: string): Promise<OwnedEventReadModel[]> {
    const rows = await activePrismaClient(this.prisma).event.findMany({
      where: { ownerId },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });

    return rows.map(toReadModel);
  }

  async getOwned(
    eventId: string,
    ownerId: string,
  ): Promise<OwnedEventReadModel | null> {
    const row = await activePrismaClient(this.prisma).event.findUnique({
      where: { id: eventId, ownerId },
    });
    return row ? toReadModel(row) : null;
  }

  async getPublished(eventId: string): Promise<OwnedEventReadModel | null> {
    const row = await activePrismaClient(this.prisma).event.findFirst({
      where: { id: eventId, status: 'published' },
    });
    return row ? toReadModel(row) : null;
  }
}

type EventRow = Awaited<
  ReturnType<PrismaClient['event']['findFirstOrThrow']>
>;

function toReadModel(row: EventRow): OwnedEventReadModel {
  return {
    ...row,
    startsAt: new Date(row.startsAt),
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
    status: EventStatus.create(row.status).value,
  };
}
