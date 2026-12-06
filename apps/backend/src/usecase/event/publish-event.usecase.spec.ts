import { describe, expect, test, vi } from 'vitest';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import { EventOwnershipAuthorizer } from '../../domain/authorization/event-ownership.gateway.js';
import { Event } from '../../domain/event/event.entity.js';
import type { EventRepository } from '../../domain/event/event.repository.js';
import { AuthorizeEventOwnerUseCase } from '../authorization/authorize-event-owner.usecase.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { PublishEventUseCase } from './publish-event.usecase.js';
import { AuthorizeEventMutationUseCase } from './authorize-event-mutation.usecase.js';

const now = new Date('2026-12-06T12:00:00.000Z');
const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

describe('PublishEventUseCase', () => {
  test('publishes and returns the persisted owned draft', async () => {
    const draft = createEvent();
    const repository = createRepository([draft]);

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId: draft.id,
      }),
    ).resolves.toMatchObject({
      id: draft.id,
      status: 'published',
      managementUrl: `/organizer/events/${draft.id}`,
    });
    expect(repository.findByIdForUpdate).toHaveBeenCalledWith(
      draft.id,
      organizer.id,
    );
    expect(repository.update).toHaveBeenCalledOnce();
    expect(repository.findById).toHaveBeenCalledOnce();
  });

  test.each(['published', 'cancelled'])(
    'does not persist a repeated or cancelled %s event',
    async (status) => {
      const event = restoreEvent(status);
      const repository = createRepository([event]);

      await expect(
        createUseCase(repository).execute({
          principal: organizer,
          eventId: event.id,
        }),
      ).rejects.toMatchObject({
        code: 'event_not_operable',
        status: 409,
      });

      expect(repository.update).not.toHaveBeenCalled();
    },
  );

  test('normalizes an uppercase UUID before acquiring the row lock', async () => {
    const draft = createEvent();
    const repository = createRepository([draft]);

    await createUseCase(repository).execute({
      principal: organizer,
      eventId: draft.id.toUpperCase(),
    });

    expect(repository.findByIdForUpdate).toHaveBeenCalledWith(
      draft.id,
      organizer.id,
    );
  });

  test('masks foreign and nonexistent events as not_found', async () => {
    const event = createEvent();
    const repository = createRepository([event]);
    const foreign = { ...organizer, id: 'organizer-b' };

    for (const eventId of [event.id, 'event-inexistent']) {
      await expect(
        createUseCase(repository).execute({
          principal: foreign,
          eventId,
        }),
      ).rejects.toMatchObject({
        code: 'not_found',
        status: 404,
        details: undefined,
      });
    }
    expect(repository.update).not.toHaveBeenCalled();
  });

  test.each([
    ['visitor', null, 'unauthenticated', 401],
    [
      'participant',
      { ...organizer, role: 'participant' as const },
      'forbidden',
      403,
    ],
  ])('rejects a %s before loading the event', async (
    _label,
    principal,
    code,
    status,
  ) => {
    const repository = createRepository();

    await expect(
      createUseCase(repository).execute({
        principal,
        eventId: 'event-id',
      }),
    ).rejects.toMatchObject({ code, status });
    expect(repository.findByIdForUpdate).not.toHaveBeenCalled();
  });

  test('maps a malformed organizer id before loading the event', async () => {
    const repository = createRepository();

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId: 'event-inexistente',
      }),
    ).rejects.toMatchObject({
      code: 'not_found',
      status: 404,
      details: undefined,
    });
    expect(repository.findByIdForUpdate).not.toHaveBeenCalled();
  });
});

function createUseCase(repository: EventRepository): PublishEventUseCase {
  return new PublishEventUseCase(
    repository,
    new AuthorizeEventOwnerUseCase(new EventOwnershipAuthorizer()),
    () => now,
    createUnitOfWork(),
    new AuthorizeEventMutationUseCase(),
  );
}

function createEvent(): Event {
  return Event.create({
    ownerId: organizer.id,
    name: 'Evento',
    startsAt: new Date('2026-12-20T21:00:00.000Z'),
    location: 'Local válido',
    capacity: 10,
    priceCents: 10000,
    now,
  });
}

function restoreEvent(status: string): Event {
  return Event.restore({
    id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
    ownerId: organizer.id,
    name: 'Evento',
    startsAt: new Date('2026-12-20T21:00:00.000Z'),
    location: 'Local válido',
    capacity: 10,
    occupiedSeats: 0,
    priceCents: 10000,
    status,
    createdAt: now,
    updatedAt: now,
  });
}

function createRepository(
  events: Event[] = [],
): EventRepository & {
  update: ReturnType<typeof vi.fn>;
  findByIdForUpdate: ReturnType<typeof vi.fn>;
} {
  return {
    findById: vi.fn(async (id) =>
      events.find((event) => event.id === id) ?? null),
    findByIdForUpdate: vi.fn(async (id, ownerId) =>
      events.find(
        (event) => event.id === id && event.ownerId === ownerId,
      ) ?? null),
    save: vi.fn(async () => undefined),
    update: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
  };
}

function createUnitOfWork(): UnitOfWork {
  return {
    run: vi.fn(async (work) => work()),
  };
}
