import { describe, expect, test } from 'vitest';
import { EventCancellation } from '../../domain/event/event-cancellation.vo.js';
import type {
  EventCancellationRepository,
  EventCancellationRepositoryInput,
  EventCancellationRepositoryResult,
} from '../../domain/event/event-cancellation.repository.js';
import { EventNotOperableError } from '../../domain/event/errors.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { CancelEventUseCase } from './cancel-event.usecase.js';
import { AuthorizeEventMutationUseCase } from './authorize-event-mutation.usecase.js';

const eventId = '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1';
const cancelledAt = new Date('2027-01-10T18:00:00.000Z');
const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

describe('CancelEventUseCase', () => {
  test('cancels an owned published event and returns the atomic snapshot', async () => {
    const repository = new BehavioralCancellationRepository([
      { eventId, ownerId: organizer.id, status: 'published' },
    ]);

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId,
        confirmed: true,
      }),
    ).resolves.toEqual(expectedOutput(false));
    expect(repository.lastInput).toEqual({
      eventId,
      actorId: organizer.id,
      cancelledAt,
    });
  });

  test('returns the same snapshot with idempotent true on repetition', async () => {
    const repository = new BehavioralCancellationRepository([
      { eventId, ownerId: organizer.id, status: 'published' },
    ]);
    const useCase = createUseCase(repository);

    await useCase.execute({
      principal: organizer,
      eventId,
      confirmed: true,
    });

    await expect(
      useCase.execute({
        principal: organizer,
        eventId,
        confirmed: true,
      }),
    ).resolves.toEqual(expectedOutput(true));
    expect(repository.cancellationCount).toBe(1);
  });

  test('masks a foreign event as not_found', async () => {
    const repository = new BehavioralCancellationRepository([
      { eventId, ownerId: organizer.id, status: 'published' },
    ]);

    await expect(
      createUseCase(repository).execute({
        principal: { ...organizer, id: 'organizer-b' },
        eventId,
        confirmed: true,
      }),
    ).rejects.toMatchObject({
      code: 'not_found',
      status: 404,
      details: undefined,
    });
    expect(repository.cancellationCount).toBe(0);
  });

  test('rejects an owned draft without changing it', async () => {
    const repository = new BehavioralCancellationRepository([
      { eventId, ownerId: organizer.id, status: 'draft' },
    ]);

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId,
        confirmed: true,
      }),
    ).rejects.toBeInstanceOf(EventNotOperableError);
    expect(repository.cancellationCount).toBe(0);
  });

  test.each([
    ['visitor', null, 'unauthenticated', 401],
    [
      'participant',
      { ...organizer, role: 'participant' as const },
      'forbidden',
      403,
    ],
  ])('rejects a %s before cancellation', async (
    _label,
    principal,
    code,
    status,
  ) => {
    const repository = new BehavioralCancellationRepository([
      { eventId, ownerId: organizer.id, status: 'published' },
    ]);

    await expect(
      createUseCase(repository).execute({
        principal,
        eventId,
        confirmed: true,
      }),
    ).rejects.toMatchObject({ code, status });
    expect(repository.lastInput).toBeUndefined();
  });

  test('requires confirmed true before calling the port', async () => {
    const repository = new BehavioralCancellationRepository([
      { eventId, ownerId: organizer.id, status: 'published' },
    ]);

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId,
        confirmed: false,
      }),
    ).rejects.toMatchObject({
      code: 'invalid_request',
      status: 422,
    });
    expect(repository.lastInput).toBeUndefined();
  });
});

function createUseCase(
  repository: EventCancellationRepository,
): CancelEventUseCase {
  return new CancelEventUseCase(
    repository,
    () => cancelledAt,
    new AuthorizeEventMutationUseCase(),
  );
}

function expectedOutput(idempotent: boolean) {
  return {
    eventId,
    status: 'cancelled',
    cancelledAt: cancelledAt.toISOString(),
    refundedCount: 1,
    cancelledCount: 1,
    availableSeats: 0,
    revenueCents: 0,
    idempotent,
  };
}

type StoredEvent = {
  eventId: string;
  ownerId: string;
  status: 'draft' | 'published' | 'cancelled';
  cancellation?: EventCancellation;
};

class BehavioralCancellationRepository
implements EventCancellationRepository {
  lastInput: EventCancellationRepositoryInput | undefined;
  cancellationCount = 0;

  constructor(private readonly events: StoredEvent[]) {}

  async cancel(
    input: EventCancellationRepositoryInput,
  ): Promise<EventCancellationRepositoryResult | null> {
    this.lastInput = input;
    const event = this.events.find(
      (candidate) =>
        candidate.eventId === input.eventId &&
        candidate.ownerId === input.actorId,
    );
    if (!event) return null;
    if (event.status === 'draft') throw new EventNotOperableError();

    if (event.cancellation) {
      return { cancellation: event.cancellation, idempotent: true };
    }

    event.cancellation = EventCancellation.create({
      eventId: input.eventId,
      cancelledAt: input.cancelledAt,
      refundedCount: 1,
      cancelledCount: 1,
    });
    event.status = 'cancelled';
    this.cancellationCount += 1;
    return { cancellation: event.cancellation, idempotent: false };
  }
}
