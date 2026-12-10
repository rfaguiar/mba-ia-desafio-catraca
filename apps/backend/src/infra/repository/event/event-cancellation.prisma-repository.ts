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
          refundedCount: 0,
          cancelledCount: 0,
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
}
