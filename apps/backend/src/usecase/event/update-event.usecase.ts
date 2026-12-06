import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { EventRepository } from '../../domain/event/event.repository.js';
import { EventId } from '../../domain/event/event-id.vo.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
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
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute(input: UpdateEventInput): Promise<UpdateEventOutput> {
    const principal = input.principal;
    if (!principal) throw new UnauthenticatedError();
    if (principal.role !== 'organizer') {
      throw new ForbiddenError();
    }
    if (!EventId.isValid(input.eventId)) throw new EventNotFoundError();
    const eventId = EventId.from(input.eventId).value;

    return this.unitOfWork.run(async () => {
      const event = await this.eventRepository.findByIdForUpdate(
        eventId,
        principal.id,
      );
      if (!event) {
        throw new EventNotFoundError();
      }

      await this.authorizeEventOwner.execute({
        principal,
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
      await this.eventRepository.update(event);
      const persisted = await this.eventRepository.findById(event.id);
      if (!persisted) throw new EventNotFoundError();

      return toOutput(persisted);
    });
  }
}
