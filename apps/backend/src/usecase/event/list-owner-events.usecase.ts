import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { EventQueries } from '../../domain/event/event.queries.js';
import {
  type ListOwnerEventsInput,
  type ListOwnerEventsOutput,
  toOwnerEventSummary,
} from './list-owner-events.dto.js';

export class ListOwnerEventsUseCase {
  constructor(private readonly eventQueries: EventQueries) {}

  async execute(input: ListOwnerEventsInput): Promise<ListOwnerEventsOutput> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'organizer') {
      throw new ForbiddenError();
    }

    const events = await this.eventQueries.listOwned(input.principal.id);
    return events.map(toOwnerEventSummary);
  }
}
