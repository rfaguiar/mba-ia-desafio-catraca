import type { EventQueries } from '../../domain/event/event.queries.js';
import {
  type ListPublicEventsOutput,
  toPublicEventSummary,
} from './list-public-events.dto.js';

export class ListPublicEventsUseCase {
  constructor(private readonly eventQueries: EventQueries) {}

  async execute(): Promise<ListPublicEventsOutput> {
    const events = await this.eventQueries.listPublished();
    return events.map(toPublicEventSummary);
  }
}
