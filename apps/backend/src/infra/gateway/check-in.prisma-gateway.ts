import type {
  PrismaClient,
} from '../../../generated/client/client.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type {
  AtomicCheckInInput,
  AtomicCheckInResult,
  CheckInGateway,
} from '../../domain/check-in/check-in.gateway.js';
import {
  EventCancelledForCheckInError,
  TicketAlreadyUsedError,
  TicketInvalidForEventError,
  TicketNotConfirmedError,
} from '../../domain/check-in/errors.js';
import type { EventOperationsPrismaQueries } from '../queries/check-in/event-operations.prisma-queries.js';

export class CheckInPrismaGateway implements CheckInGateway {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly eventOperations: EventOperationsPrismaQueries,
  ) {}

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

      const events = await transaction.$queryRaw<
        Array<{ status: string }>
      >`
        SELECT "status"
        FROM "events"
        WHERE "id" = ${input.eventId}::uuid
          AND "owner_id" = ${input.ownerId}::uuid
          AND "status" <> 'draft'
        FOR UPDATE
      `;
      const event = events[0];
      if (!event) throw new EventNotFoundError();
      if (event.status === 'cancelled') {
        throw new EventCancelledForCheckInError();
      }

      const currentTicket = await transaction.ticket.findUniqueOrThrow({
        where: { id: ticket.id },
        select: { status: true, checkedIn: true },
      });
      if (currentTicket.status !== 'confirmed') {
        throw new TicketNotConfirmedError();
      }
      if (currentTicket.checkedIn) {
        throw new TicketAlreadyUsedError();
      }

      const rows = await transaction.$queryRaw<
        Array<{
          id: string;
          checked_in_at: Date;
        }>
      >`
        UPDATE "tickets"
        SET "checked_in" = true,
            "checked_in_at" = now(),
            "updated_at" = now()
        WHERE "id" = ${ticket.id}::uuid
          AND "event_id" = ${input.eventId}::uuid
          AND "status" = 'confirmed'
          AND "checked_in" = false
        RETURNING "id", "checked_in_at"
      `;
      const checkedIn = rows[0];
      if (!checkedIn) {
        const current = await transaction.ticket.findUniqueOrThrow({
          where: { id: ticket.id },
          select: { status: true, checkedIn: true },
        });
        if (current.status !== 'confirmed') {
          throw new TicketNotConfirmedError();
        }
        throw new TicketAlreadyUsedError();
      }

      const dashboard = await this.eventOperations.getSnapshotWith(
        transaction,
        input.eventId,
        input.ownerId,
      );
      if (!dashboard) throw new EventNotFoundError();
      return {
        ticket: {
          ticketId: ticket.id,
          eventId: input.eventId,
          code: input.code,
          status: 'confirmed',
          checkedIn: true,
          checkedInAt: checkedIn.checked_in_at,
        },
        dashboard,
      };
    });
  }
}
