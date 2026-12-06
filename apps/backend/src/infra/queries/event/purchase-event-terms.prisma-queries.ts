import type { PrismaClient } from '../../../../generated/client/client.js';
import type {
  PurchaseEventTermsQueries,
  PurchaseEventTermsSnapshot,
} from '../../../domain/event/purchase-event-terms.queries.js';
import { activePrismaClient } from '../../persistence/prisma-transaction-context.js';

export class PurchaseEventTermsPrismaQueries
implements PurchaseEventTermsQueries {
  constructor(private readonly prisma: PrismaClient) {}

  async getPublishedTerms(
    eventId: string,
  ): Promise<PurchaseEventTermsSnapshot | null> {
    const row = await activePrismaClient(this.prisma).event.findFirst({
      where: { id: eventId, status: 'published' },
      select: {
        id: true,
        capacity: true,
        occupiedSeats: true,
        priceCents: true,
      },
    });
    if (!row) return null;

    return Object.freeze({
      eventId: row.id,
      status: 'published' as const,
      capacity: row.capacity,
      occupiedSeats: row.occupiedSeats,
      availableSeats: row.capacity - row.occupiedSeats,
      priceCents: row.priceCents,
    });
  }
}
