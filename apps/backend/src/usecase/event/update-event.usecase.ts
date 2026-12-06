import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { EventRepository } from '../../domain/event/event.repository.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type { AuthorizeEventOwnerUseCase } from '../authorization/authorize-event-owner.usecase.js';
import {
  type UpdateEventInput,
  type UpdateEventOutput,
} from './update-event.dto.js';
import { toOutput } from './create-event.dto.js';

type ExecuteAuthorizeEventOwner = Pick<
  AuthorizeEventOwnerUseCase,
  'execute'
>;

export class UpdateEventUseCase {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly authorizeEventOwner: ExecuteAuthorizeEventOwner,
    private readonly clock: () => Date,
  ) {}

  async execute(input: UpdateEventInput): Promise<UpdateEventOutput> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'organizer') {
      throw new ForbiddenError();
    }

    const event = await this.eventRepository.findById(input.eventId);
    if (!event || event.ownerId !== input.principal.id) {
      throw new EventNotFoundError();
    }

    await this.authorizeEventOwner.execute({
      principal: input.principal,
      ownerId: event.ownerId,
    });

    event.update({
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.startsAt === undefined
        ? {}
        : { startsAt: new Date(input.startsAt) }),
      ...(input.location === undefined ? {} : { location: input.location }),
      ...(input.capacity === undefined ? {} : { capacity: input.capacity }),
      ...(input.priceCents === undefined
        ? {}
        : { priceCents: input.priceCents }),
      now: this.clock(),
    });
    await this.eventRepository.save(event);

    return toOutput(event);
  }
}
