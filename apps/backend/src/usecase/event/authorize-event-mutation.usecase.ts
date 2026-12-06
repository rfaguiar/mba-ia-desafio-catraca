import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import { EventId } from '../../domain/event/event-id.vo.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type { AuthorizeEventMutationInput } from './authorize-event-mutation.dto.js';

export class AuthorizeEventMutationUseCase {
  async execute(input: AuthorizeEventMutationInput): Promise<void> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'organizer') throw new ForbiddenError();
    if (input.eventId !== undefined && !EventId.isValid(input.eventId)) {
      throw new EventNotFoundError();
    }
  }
}
