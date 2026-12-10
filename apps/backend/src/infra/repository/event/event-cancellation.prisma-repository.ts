import type {
  Prisma,
  PrismaClient,
} from '../../../../generated/client/client.js';
import type {
  EventCancellationRepository,
  EventCancellationRepositoryInput,
  EventCancellationRepositoryResult,
} from '../../../domain/event/event-cancellation.repository.js';
import { EventCancellation } from '../../../domain/event/event-cancellation.vo.js';
import { EventNotOperableError } from '../../../domain/event/errors.js';
import { toDomain } from './event.mapper.js';

export class EventCancellationPrismaRepository
implements EventCancellationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async cancel(
    input: EventCancellationRepositoryInput,
  ): Promise<EventCancellationRepositoryResult | null> {
    return this.prisma.$transaction(async (transaction) => {
      const row = await this.findOwnedEventForUpdate(transaction, input);
      if (!row) return null;
      if (row.status !== 'published') {
        throw new EventNotOperableError();
      }

      const event = toDomain(row);
      event.cancel(input.cancelledAt);
      const transitions = await this.transitionTickets(transaction, input);
      await transaction.event.updateMany({
        where: {
          id: event.id,
          ownerId: input.actorId,
          status: 'published',
        },
        data: {
          status: event.status,
          occupiedSeats: event.occupiedSeats,
          cancelledAt: event.cancelledAt,
          cancelledById: input.actorId,
          updatedAt: event.updatedAt,
        },
      });

      return {
        cancellation: EventCancellation.create({
          eventId: event.id,
          cancelledAt: input.cancelledAt,
          refundedCount: transitions.filter(
            ({ previousStatus }) => previousStatus === 'confirmed',
          ).length,
          cancelledCount: transitions.filter(
            ({ previousStatus }) => previousStatus === 'pending',
          ).length,
        }),
        idempotent: false,
      };
    });
  }

  private async findOwnedEventForUpdate(
    transaction: Prisma.TransactionClient,
    input: EventCancellationRepositoryInput,
  ) {
    await transaction.$queryRaw`
      SELECT "id"
      FROM "events"
      WHERE "id"::text = ${input.eventId}
        AND "owner_id"::text = ${input.actorId}
      FOR UPDATE
    `;

    return transaction.event.findFirst({
      where: {
        id: input.eventId,
        ownerId: input.actorId,
      },
    });
  }

  private transitionTickets(
    transaction: Prisma.TransactionClient,
    input: EventCancellationRepositoryInput,
  ): Promise<Array<{ previousStatus: 'confirmed' | 'pending' }>> {
    return transaction.$queryRaw`
      WITH "eligible_tickets" AS (
        SELECT "id", "status" AS "previous_status"
        FROM "tickets"
        WHERE "event_id"::text = ${input.eventId}
          AND "status" IN ('confirmed', 'pending')
        FOR UPDATE
      ),
      "transitioned_tickets" AS (
        UPDATE "tickets" AS "ticket"
        SET
          "status" = CASE
            WHEN "eligible_tickets"."previous_status" = 'confirmed'
              THEN 'refunded'
            ELSE 'cancelled'
          END,
          "updated_at" = ${input.cancelledAt}
        FROM "eligible_tickets"
        WHERE "ticket"."id" = "eligible_tickets"."id"
        RETURNING "eligible_tickets"."previous_status" AS "previousStatus"
      )
      SELECT "previousStatus" FROM "transitioned_tickets"
    `;
  }
}
