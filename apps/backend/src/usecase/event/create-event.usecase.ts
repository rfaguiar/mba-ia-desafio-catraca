import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import { Event } from '../../domain/event/event.entity.js';
import type { EventRepository } from '../../domain/event/event.repository.js';
import {
  type CreateEventInput,
  type CreateEventOutput,
  toOutput,
} from './create-event.dto.js';

export class CreateEventUseCase {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly clock: () => Date,
  ) {}

  async execute(input: CreateEventInput): Promise<CreateEventOutput> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'organizer') {
      throw new ForbiddenError();
    }

    const event = Event.create({
      ownerId: input.principal.id,
      name: input.name,
      startsAt: new Date(input.startsAt),
      location: input.location,
      capacity: input.capacity,
      priceCents: input.priceCents,
      now: this.clock(),
    });

    await this.eventRepository.save(event);
    return toOutput(event);
  }
}
