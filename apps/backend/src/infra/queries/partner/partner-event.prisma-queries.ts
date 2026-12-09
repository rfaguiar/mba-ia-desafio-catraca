import type { EventQueries } from '../../../domain/event/event.queries.js';
import type {
  PartnerEventQueries,
  PartnerEventReadModel,
} from '../../../domain/partner/partner-event.queries.js';

export class PartnerEventPrismaQueries implements PartnerEventQueries {
  constructor(
    private readonly eventQueries: Pick<EventQueries, 'listPublished'>,
  ) {}

  async listPublished(): Promise<ReadonlyArray<PartnerEventReadModel>> {
    const events = await this.eventQueries.listPublished();
    return events.map((event) => ({
      id: event.id,
      name: event.name,
      startsAt: event.startsAt.toISOString(),
      priceCents: event.priceCents,
      availableSeats: event.availableSeats,
    }));
  }
}
