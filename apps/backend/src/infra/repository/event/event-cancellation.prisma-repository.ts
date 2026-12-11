import type {
  Prisma,
  PrismaClient,
} from '../../../../generated/client/client.js';
import type {
  EventCancellationRepository,
  EventCancellationRepositoryInput,
  EventCancellationRepositoryResult,
} from '../../../domain/event/event-cancellation.repository.js';
import { EventCancellationEvent } from '../../../domain/event/event-cancellation-event.entity.js';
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
      if (row.status === 'cancelled') {
        const durableEvent =
          await transaction.eventCancellationEvent.findUnique({
            where: { eventId: row.id },
          });
        if (!durableEvent) {
          throw new Error('Cancelled event is missing its durable snapshot');
        }

        return {
          cancellation: EventCancellation.restore({
            eventId: durableEvent.eventId,
            cancelledAt: durableEvent.cancelledAt,
            refundedCount: durableEvent.refundedCount,
            cancelledCount: durableEvent.cancelledCount,
          }),
          idempotent: true,
        };
      }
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

      const cancellation = EventCancellation.create({
        eventId: event.id,
        cancelledAt: input.cancelledAt,
        refundedCount: transitions.filter(
          ({ previousStatus }) => previousStatus === 'confirmed',
        ).length,
        cancelledCount: transitions.filter(
          ({ previousStatus }) => previousStatus === 'pending',
        ).length,
      });
      await this.completeAffectedJobs(
        transaction,
        transitions.map(({ id }) => id),
        input.cancelledAt,
      );
      await this.persistCancellationEvent(
        transaction,
        EventCancellationEvent.create({
          cancellation,
          actorId: input.actorId,
        }),
      );

      return {
        cancellation,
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
      WHERE "id" = ${input.eventId}::uuid
        AND "owner_id" = ${input.actorId}::uuid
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
  ): Promise<Array<{
    id: string;
    previousStatus: 'confirmed' | 'pending';
  }>> {
    return transaction.$queryRaw`
      WITH "eligible_tickets" AS (
        SELECT "id", "status" AS "previous_status"
        FROM "tickets"
        WHERE "event_id" = ${input.eventId}::uuid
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
        RETURNING
          "ticket"."id",
          "eligible_tickets"."previous_status" AS "previousStatus"
      )
      SELECT "id", "previousStatus" FROM "transitioned_tickets"
    `;
  }

  private async completeAffectedJobs(
    transaction: Prisma.TransactionClient,
    ticketIds: string[],
    completedAt: Date,
  ): Promise<void> {
    if (ticketIds.length === 0) return;

    await transaction.foundationJob.updateMany({
      where: {
        ticketId: { in: ticketIds },
        status: { not: 'completed' },
      },
      data: {
        status: 'completed',
        lockedAt: null,
        leaseExpiresAt: null,
        completedAt,
        lastError: null,
      },
    });
  }

  private async persistCancellationEvent(
    transaction: Prisma.TransactionClient,
    event: EventCancellationEvent,
  ): Promise<void> {
    await transaction.eventCancellationEvent.create({
      data: {
        id: event.id,
        eventId: event.eventId,
        type: event.type,
        aggregateVersion: event.aggregateVersion,
        actorId: event.actorId,
        cancelledAt: event.occurredAt,
        refundedCount: event.refundedCount,
        cancelledCount: event.cancelledCount,
      },
    });
  }
}
