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
  EventCancelledForCheckInError,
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

      const events = await transaction.$queryRaw<
        Array<{ status: string }>
      >`
        SELECT "status"
        FROM "events"
        WHERE "id"::text = ${input.eventId}
          AND "owner_id"::text = ${input.ownerId}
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
        WHERE "id"::text = ${ticket.id}
          AND "event_id"::text = ${input.eventId}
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

      const dashboard = await readSnapshot(transaction, input);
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

async function readSnapshot(
  transaction: Prisma.TransactionClient,
  input: AtomicCheckInInput,
): Promise<OperationalSnapshot> {
  const rows = await transaction.$queryRaw<
    Array<{
      event_id: string;
      event_status: string;
      confirmed: number;
      pending: number;
      check_ins: number;
      available_seats: number;
      revenue_cents: number;
      refunded: number;
      checked_at: Date;
    }>
  >`
    SELECT
      e."id"::text AS event_id,
      e."status" AS event_status,
      COUNT(*) FILTER (WHERE t."status" = 'confirmed')::integer AS confirmed,
      COUNT(*) FILTER (WHERE t."status" = 'pending')::integer AS pending,
      COUNT(*) FILTER (
        WHERE t."status" = 'confirmed' AND t."checked_in" = true
      )::integer AS check_ins,
      CASE WHEN e."status" = 'cancelled'
        THEN 0
        ELSE GREATEST(e."capacity" - e."occupied_seats", 0)
      END AS available_seats,
      COALESCE(SUM(t."price_cents") FILTER (
        WHERE t."status" = 'confirmed'
      ), 0)::integer AS revenue_cents,
      COUNT(*) FILTER (WHERE t."status" = 'refunded')::integer AS refunded,
      now() AS checked_at
    FROM "events" e
    LEFT JOIN "tickets" t ON t."event_id" = e."id"
    WHERE e."id"::text = ${input.eventId}
      AND e."owner_id"::text = ${input.ownerId}
    GROUP BY
      e."id",
      e."status",
      e."capacity",
      e."occupied_seats"
  `;
  const snapshot = rows[0];
  if (!snapshot) throw new EventNotFoundError();

  return OperationalSnapshot.create({
    eventId: snapshot.event_id,
    eventStatus:
      snapshot.event_status === 'cancelled' ? 'cancelled' : 'published',
    confirmed: snapshot.confirmed,
    pending: snapshot.pending,
    checkIns: snapshot.check_ins,
    availableSeats: snapshot.available_seats,
    revenueCents: snapshot.revenue_cents,
    refunded: snapshot.refunded,
    checkedAt: snapshot.checked_at,
  });
}
