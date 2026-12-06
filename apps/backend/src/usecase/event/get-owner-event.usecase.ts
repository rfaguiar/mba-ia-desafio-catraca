import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { EventQueries } from '../../domain/event/event.queries.js';
import { EventId } from '../../domain/event/event-id.vo.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type {
  GetOwnerEventInput,
  GetOwnerEventOutput,
} from './get-owner-event.dto.js';
import { toOwnerEventSummary } from './list-owner-events.dto.js';

export class GetOwnerEventUseCase {
  constructor(private readonly eventQueries: EventQueries) {}

  async execute(input: GetOwnerEventInput): Promise<GetOwnerEventOutput> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'organizer') {
      throw new ForbiddenError();
    }
    if (!EventId.isValid(input.eventId)) throw new EventNotFoundError();
    const eventId = EventId.from(input.eventId).value;

    const event = await this.eventQueries.getOwned(
      eventId,
      input.principal.id,
    );
    if (!event) throw new EventNotFoundError();

    return toOwnerEventSummary(event);
  }
}
