import type { PrismaClient } from '../../../../generated/client/client.js';
import {
  EventNotAvailableError,
  ReservationConflictError,
  SoldOutError,
} from '../../../domain/ticket/errors.js';
import { Ticket } from '../../../domain/ticket/ticket.entity.js';
import type {
  ReserveTicketCommand,
  TicketRepository,
} from '../../../domain/ticket/ticket.repository.js';
import type { TicketReservationRepository } from '../../../domain/ticket/ticket-reservation.repository.js';
import { activePrismaClient } from '../../persistence/prisma-transaction-context.js';
import { TicketMapper } from './ticket.mapper.js';

type LockedEventRow = {
  id: string;
  status: string;
  capacity: number;
  occupied_seats: number;
  price_cents: number;
};

type OccupiedCountRow = {
  occupied: number;
};

export class TicketPrismaRepository
implements TicketRepository, TicketReservationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Ticket | null> {
    const row = await activePrismaClient(this.prisma).ticket.findUnique({
      where: { id },
    });
    return row ? TicketMapper.toDomain(row) : null;
  }

  async save(ticket: Ticket): Promise<void> {
    const data = TicketMapper.toPersistence(ticket);
    await activePrismaClient(this.prisma).ticket.upsert({
      where: { id: ticket.id },
      create: data,
      update: data,
    });
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).ticket.deleteMany({ where: { id } });
  }

  async reserve(command: ReserveTicketCommand): Promise<Ticket> {
    return this.prisma.$transaction(async (transaction) => {
      const eventRows = await transaction.$queryRaw<LockedEventRow[]>`
        SELECT
          "id",
          "status",
          "capacity",
          "occupied_seats",
          "price_cents"
        FROM "events"
        WHERE "id" = ${command.eventId}::uuid
        FOR UPDATE
      `;
      const event = eventRows[0];
      if (!event || event.status !== 'published') {
        throw new EventNotAvailableError();
      }

      const countRows = await transaction.$queryRaw<OccupiedCountRow[]>`
        SELECT count(*)::int AS "occupied"
        FROM "tickets"
        WHERE "event_id" = ${event.id}::uuid
          AND "status" IN ('pending', 'confirmed')
      `;
      const occupied = countRows[0]?.occupied ?? 0;
      if (occupied !== event.occupied_seats) {
        throw new ReservationConflictError();
      }
      if (occupied >= event.capacity) throw new SoldOutError();

      const incremented = await transaction.event.updateMany({
        where: {
          id: event.id,
          status: 'published',
          occupiedSeats: occupied,
        },
        data: {
          occupiedSeats: { increment: 1 },
        },
      });
      if (incremented.count !== 1) throw new ReservationConflictError();

      const ticket = Ticket.create({
        eventId: event.id,
        channel: command.channel,
        participantId:
          command.channel === 'web' ? command.actorId : undefined,
        buyerEmail:
          command.channel === 'partner' ? command.buyerEmail : undefined,
        priceCents: event.price_cents,
        now: new Date(),
      });
      await transaction.ticket.create({
        data: TicketMapper.toPersistence(ticket),
      });
      await transaction.foundationJob.create({
        data: {
          kind: 'process_payment',
          ticketId: ticket.id,
          payload: { cardSuffix: command.cardSuffix },
        },
      });

      return ticket;
    });
  }
}
