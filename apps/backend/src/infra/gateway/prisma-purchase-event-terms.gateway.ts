import type { EventQueries } from '../../domain/event/event.queries.js';
import type {
  PurchaseEventTermsGateway,
  PurchaseEventTermsSnapshot,
} from '../../domain/event/purchase-event-terms.gateway.js';

export class PrismaPurchaseEventTermsGateway
implements PurchaseEventTermsGateway {
  constructor(private readonly eventQueries: EventQueries) {}

  async findPublished(
    eventId: string,
  ): Promise<PurchaseEventTermsSnapshot | null> {
    const event = await this.eventQueries.getPublished(eventId);
    if (!event) return null;

    return Object.freeze({
      eventId: event.id,
      status: 'published' as const,
      capacity: event.capacity,
      occupiedSeats: event.occupiedSeats,
      availableSeats: event.capacity - event.occupiedSeats,
      priceCents: event.priceCents,
    });
  }
}
