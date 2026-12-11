import type { PrismaClient } from '../../../../generated/client/client.js';
import type {
  EventQueries,
  OperationalEventQueries,
  OwnedEventReadModel,
  PublicEventReadModel,
} from '../../../domain/event/event.queries.js';
import { EventStatus } from '../../../domain/event/event-status.vo.js';
import { activePrismaClient } from '../../persistence/prisma-transaction-context.js';
import { toCancelledEventSnapshotOutput } from '../../../usecase/event/get-cancelled-event-snapshot.dto.js';
import { classifyCancelledTicketCheckIn } from '../../../usecase/ticket/classify-cancelled-ticket-check-in.dto.js';

export class EventPrismaQueries implements EventQueries, OperationalEventQueries {
  constructor(private readonly prisma: PrismaClient) {}

  async listOwned(ownerId: string): Promise<OwnedEventReadModel[]> {
    const rows = await activePrismaClient(this.prisma).event.findMany({
      where: { ownerId },
      include: {
        _count: {
          select: {
            tickets: { where: { status: 'refunded' } },
          },
        },
      },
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
      include: {
        _count: {
          select: {
            tickets: { where: { status: 'refunded' } },
          },
        },
      },
    });
    return row ? toReadModel(row) : null;
  }

  async listPublished(): Promise<PublicEventReadModel[]> {
    const rows = await activePrismaClient(this.prisma).event.findMany({
      where: { status: 'published' },
      select: {
        id: true,
        name: true,
        startsAt: true,
        location: true,
        capacity: true,
        occupiedSeats: true,
        priceCents: true,
      },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      ...row,
      startsAt: new Date(row.startsAt),
      availableSeats: Math.max(0, row.capacity - row.occupiedSeats),
    }));
  }

  async listAvailableForCatalog(): Promise<
    ReadonlyArray<Pick<
      PublicEventReadModel,
      'id' | 'name' | 'startsAt' | 'location' | 'priceCents' | 'availableSeats'
    >>
  > {
    return this.listPublished();
  }

  async getCancelledOperationalSnapshot(
    eventId: string,
  ): ReturnType<OperationalEventQueries['getCancelledOperationalSnapshot']> {
    const event = await activePrismaClient(this.prisma).event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        status: true,
        cancelledAt: true,
        _count: {
          select: {
            tickets: { where: { status: 'refunded' } },
          },
        },
      },
    });
    if (!event || event.status !== 'cancelled') return null;

    return {
      eventId: event.id,
      eventStatus: EventStatus.create(event.status).value,
      cancelledAt: event.cancelledAt ? new Date(event.cancelledAt) : null,
      availableSeats: 0,
      revenueCents: 0,
      refunded: event._count.tickets,
    };
  }

  async getCancelledOperationalSnapshotOutput(eventId: string) {
    const snapshot = await this.getCancelledOperationalSnapshot(eventId);
    return snapshot ? toCancelledEventSnapshotOutput(snapshot) : null;
  }

  async findCheckInTicket(
    eventId: string,
    code: string,
  ): ReturnType<OperationalEventQueries['findCheckInTicket']> {
    const ticket = await activePrismaClient(this.prisma).ticket.findUnique({
      where: { code },
      select: { eventId: true, status: true, checkedIn: true },
    });
    return {
      belongsToEvent: ticket?.eventId === eventId,
      status: ticket?.eventId === eventId ? ticket.status : null,
      checkedIn: ticket?.eventId === eventId && ticket.checkedIn,
    };
  }

  async classifyCheckInTicket(
    eventId: string,
    code: string,
    eventStatus: string,
  ) {
    const ticket = await this.findCheckInTicket(eventId, code);
    return classifyCancelledTicketCheckIn({
      ...ticket,
      eventStatus,
      ticketStatus: ticket.status,
    });
  }
}

type EventRow = Awaited<
  ReturnType<PrismaClient['event']['findFirstOrThrow']>
> & {
  _count: { tickets: number };
};

function toReadModel(row: EventRow): OwnedEventReadModel {
  return {
    ...row,
    startsAt: new Date(row.startsAt),
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
    status: EventStatus.create(row.status).value,
    cancelledAt: row.cancelledAt ? new Date(row.cancelledAt) : null,
    refundedCount: row._count.tickets,
  };
}
