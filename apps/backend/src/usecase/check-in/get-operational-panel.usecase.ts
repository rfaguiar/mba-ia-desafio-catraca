import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { EventOperationsQueries } from '../../domain/check-in/event-operations.queries.js';
import { EventId } from '../../domain/event/event-id.vo.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import {
  type GetOperationalPanelInput,
  type OperationalPanelOutput,
  toOperationalPanelOutput,
} from './get-operational-panel.dto.js';

export class GetOperationalPanelUseCase {
  constructor(private readonly queries: EventOperationsQueries) {}

  async execute(
    input: GetOperationalPanelInput,
  ): Promise<OperationalPanelOutput> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'organizer') {
      throw new ForbiddenError();
    }
    if (!EventId.isValid(input.eventId)) throw new EventNotFoundError();

    const snapshot = await this.queries.getSnapshot(
      EventId.from(input.eventId).value,
      input.principal.id,
    );
    if (!snapshot) throw new EventNotFoundError();
    return toOperationalPanelOutput(snapshot);
  }
}
