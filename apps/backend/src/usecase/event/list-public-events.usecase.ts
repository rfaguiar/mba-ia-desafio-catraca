import type { EventQueries } from '../../domain/event/event.queries.js';
import { toAvailableCatalogEventOutput } from './list-available-catalog-events.dto.js';
import type { ListPublicEventsOutput } from './list-public-events.dto.js';

export class ListPublicEventsUseCase {
  constructor(private readonly eventQueries: EventQueries) {}

  async execute(): Promise<ListPublicEventsOutput> {
    const events = await this.eventQueries.listPublished();
    return events.map(toAvailableCatalogEventOutput);
  }
}
