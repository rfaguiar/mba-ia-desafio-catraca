import type { PartnerEventQueries } from '../../domain/partner/partner-event.queries.js';
import {
  type ListPartnerEventsOutput,
  toPartnerEventOutput,
} from './list-partner-events.dto.js';

export class ListPartnerEventsUseCase {
  constructor(private readonly partnerEvents: PartnerEventQueries) {}

  async execute(): Promise<ListPartnerEventsOutput> {
    const events = await this.partnerEvents.listPublished();
    return events.map(toPartnerEventOutput);
  }
}
