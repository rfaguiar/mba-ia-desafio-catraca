import { Event } from '../../domain/event/event.entity.js';
import type { EventRepository } from '../../domain/event/event.repository.js';
import type { AuthorizeEventMutationUseCase } from './authorize-event-mutation.usecase.js';
import {
  type CreateEventInput,
  type CreateEventOutput,
  toOutput,
} from './create-event.dto.js';

export class CreateEventUseCase {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly clock: () => Date,
    private readonly authorizeEventMutation: Pick<
      AuthorizeEventMutationUseCase,
      'execute'
    >,
  ) {}

  async execute(input: CreateEventInput): Promise<CreateEventOutput> {
    const principal = await this.authorizeEventMutation.execute({
      principal: input.principal,
    });

    const event = Event.create({
      ownerId: principal.id,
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
