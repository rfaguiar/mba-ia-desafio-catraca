import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { CheckInGateway } from '../../domain/check-in/check-in.gateway.js';
import type { EventOperationsQueries } from '../../domain/check-in/event-operations.queries.js';
import { EventId } from '../../domain/event/event-id.vo.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import {
  type CheckInTicketInput,
  type CheckInTicketOutput,
  toCheckInTicketOutput,
} from './check-in-ticket.dto.js';

export class CheckInTicketUseCase {
  constructor(
    private readonly queries: EventOperationsQueries,
    private readonly gateway: CheckInGateway,
  ) {}

  async execute(
    input: CheckInTicketInput,
  ): Promise<CheckInTicketOutput> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'organizer') {
      throw new ForbiddenError();
    }
    if (!EventId.isValid(input.eventId)) throw new EventNotFoundError();

    const eventId = EventId.from(input.eventId).value;
    const owned = await this.queries.isOwned(
      eventId,
      input.principal.id,
    );
    if (!owned) throw new EventNotFoundError();

    const result = await this.gateway.checkIn({
      eventId,
      ownerId: input.principal.id,
      code: input.code,
    });
    return toCheckInTicketOutput(result);
  }
}
