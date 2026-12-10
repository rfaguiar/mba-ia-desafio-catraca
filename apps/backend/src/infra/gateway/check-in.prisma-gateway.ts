import type {
  Prisma,
  PrismaClient,
} from '../../../generated/client/client.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type {
  AtomicCheckInInput,
  AtomicCheckInResult,
  CheckInGateway,
} from '../../domain/check-in/check-in.gateway.js';
import {
  TicketAlreadyUsedError,
  TicketInvalidForEventError,
  TicketNotConfirmedError,
} from '../../domain/check-in/errors.js';
import { OperationalSnapshot } from '../../domain/check-in/operational-snapshot.vo.js';

export class CheckInPrismaGateway implements CheckInGateway {
  constructor(private readonly prisma: PrismaClient) {}

  async checkIn(input: AtomicCheckInInput): Promise<AtomicCheckInResult> {
    return this.prisma.$transaction(async (transaction) => {
      const ticket = await transaction.ticket.findUnique({
        where: { code: input.code },
        select: {
          id: true,
          eventId: true,
          status: true,
          checkedIn: true,
        },
      });
      if (ticket === null || ticket.eventId !== input.eventId) {
        throw new TicketInvalidForEventError();
      }
      if (ticket.status !== 'confirmed') {
        throw new TicketNotConfirmedError();
      }
      if (ticket.checkedIn) {
        throw new TicketAlreadyUsedError();
      }

      const updatedAt = new Date();
      const updated = await transaction.ticket.updateMany({
        where: {
          id: ticket.id,
          eventId: input.eventId,
          status: 'confirmed',
          checkedIn: false,
        },
        data: {
          checkedIn: true,
          checkedInAt: updatedAt,
          updatedAt,
        },
      });
      if (updated.count !== 1) {
        const current = await transaction.ticket.findUniqueOrThrow({
          where: { id: ticket.id },
          select: { status: true, checkedIn: true },
        });
        if (current.status !== 'confirmed') {
          throw new TicketNotConfirmedError();
        }
        throw new TicketAlreadyUsedError();
      }

      const dashboard = await readSnapshot(transaction, input);
      return {
        ticket: {
          ticketId: ticket.id,
          eventId: input.eventId,
          code: input.code,
          status: 'confirmed',
          checkedIn: true,
          checkedInAt: updatedAt,
        },
        dashboard,
      };
    });
  }
}

async function readSnapshot(
  transaction: Prisma.TransactionClient,
  input: AtomicCheckInInput,
): Promise<OperationalSnapshot> {
  const event = await transaction.event.findUnique({
    where: { id: input.eventId, ownerId: input.ownerId },
  });
  if (!event) throw new EventNotFoundError();

  const tickets = await transaction.ticket.findMany({
    where: { eventId: input.eventId },
    select: { status: true, checkedIn: true, priceCents: true },
  });
  const confirmed = tickets.filter(({ status }) => status === 'confirmed');
  return OperationalSnapshot.create({
    eventId: event.id,
    eventStatus:
      event.status === 'cancelled' ? 'cancelled' : 'published',
    confirmed: confirmed.length,
    pending: tickets.filter(({ status }) => status === 'pending').length,
    checkIns: confirmed.filter(({ checkedIn }) => checkedIn).length,
    availableSeats:
      event.status === 'cancelled'
        ? 0
        : Math.max(0, event.capacity - event.occupiedSeats),
    revenueCents: confirmed.reduce(
      (total, ticket) => total + ticket.priceCents,
      0,
    ),
    refunded: tickets.filter(({ status }) => status === 'refunded').length,
    checkedAt: new Date(),
  });
}
