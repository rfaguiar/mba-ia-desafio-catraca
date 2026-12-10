import type { EventCancellationRepository } from '../../domain/event/event-cancellation.repository.js';
import { EventId } from '../../domain/event/event-id.vo.js';
import {
  EventNotFoundError,
  InvalidEventCancellationConfirmationError,
} from '../../domain/event/errors.js';
import type { AuthorizeEventMutationUseCase } from './authorize-event-mutation.usecase.js';
import {
  type CancelEventInput,
  type CancelEventOutput,
  toCancelEventOutput,
} from './cancel-event.dto.js';

export class CancelEventUseCase {
  constructor(
    private readonly cancellations: EventCancellationRepository,
    private readonly clock: () => Date,
    private readonly authorizeEventMutation: Pick<
      AuthorizeEventMutationUseCase,
      'execute'
    >,
  ) {}

  async execute(input: CancelEventInput): Promise<CancelEventOutput> {
    const principal = await this.authorizeEventMutation.execute({
      principal: input.principal,
      eventId: input.eventId,
    });
    if (input.confirmed !== true) {
      throw new InvalidEventCancellationConfirmationError();
    }

    const result = await this.cancellations.cancel({
      eventId: EventId.from(input.eventId).value,
      actorId: principal.id,
      cancelledAt: new Date(this.clock().getTime()),
    });
    if (!result) throw new EventNotFoundError();

    return toCancelEventOutput(
      result.cancellation.toSnapshot(result.idempotent),
    );
  }
}
