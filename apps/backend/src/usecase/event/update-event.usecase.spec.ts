import { describe, expect, test, vi } from 'vitest';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import { EventOwnershipAuthorizer } from '../../domain/authorization/event-ownership.gateway.js';
import { Event } from '../../domain/event/event.entity.js';
import type { EventRepository } from '../../domain/event/event.repository.js';
import { AuthorizeEventOwnerUseCase } from '../authorization/authorize-event-owner.usecase.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { UpdateEventUseCase } from './update-event.usecase.js';
import { AuthorizeEventMutationUseCase } from './authorize-event-mutation.usecase.js';

const now = new Date('2026-12-06T12:00:00.000Z');
const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

describe('UpdateEventUseCase', () => {
  test('updates and persists an owned event once', async () => {
    const event = createEvent();
    const repository = createRepository([event]);
    const useCase = createUseCase(repository);

    await expect(
      useCase.execute({
        principal: organizer,
        eventId: event.id,
        name: 'Nome novo',
        startsAt: '2026-12-22T21:00:00.000Z',
        location: 'Novo local',
        priceCents: 12000,
      }),
    ).resolves.toMatchObject({
      id: event.id,
      name: 'Nome novo',
      startsAt: '2026-12-22T21:00:00.000Z',
      location: 'Novo local',
      priceCents: 12000,
      managementUrl: `/organizer/events/${event.id}`,
    });
    expect(repository.findByIdForUpdate).toHaveBeenCalledWith(
      event.id,
      organizer.id,
    );
    expect(repository.findById).toHaveBeenCalledOnce();
    expect(repository.update).toHaveBeenCalledOnce();
  });

  test('normalizes an uppercase UUID before acquiring the row lock', async () => {
    const event = createEvent();
    const repository = createRepository([event]);

    await createUseCase(repository).execute({
      principal: organizer,
      eventId: event.id.toUpperCase(),
      name: 'Nome novo',
    });

    expect(repository.findByIdForUpdate).toHaveBeenCalledWith(
      event.id,
      organizer.id,
    );
  });

  test('does not persist a partial update with a past start', async () => {
    const event = createEvent();
    const repository = createRepository([event]);

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId: event.id,
        name: 'Nome inválido de persistir',
        startsAt: '2026-12-05T21:00:00.000Z',
      }),
    ).rejects.toMatchObject({
      code: 'event_start_not_in_future',
      status: 422,
    });
    expect(event.name).toBe('Evento');
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('does not mutate or persist a cancelled event', async () => {
    const event = Event.restore({
      id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      ownerId: organizer.id,
      name: 'Evento cancelado',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      location: 'Local válido',
      capacity: 10,
      occupiedSeats: 0,
      priceCents: 10000,
      status: 'cancelled',
      cancelledAt: new Date('2026-12-06T13:00:00.000Z'),
      createdAt: now,
      updatedAt: new Date('2026-12-06T13:00:00.000Z'),
    });
    const repository = createRepository([event]);

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId: event.id,
        name: 'Não alterar',
      }),
    ).rejects.toMatchObject({
      code: 'event_not_operable',
      status: 409,
    });
    expect(event.name).toBe('Evento cancelado');
    expect(repository.update).not.toHaveBeenCalled();
  });

  test('returns occupancy reloaded after the conditional update', async () => {
    const stale = createEvent();
    const current = Event.restore({
      id: stale.id,
      ownerId: organizer.id,
      name: stale.name,
      startsAt: stale.startsAt,
      location: stale.location,
      capacity: 12,
      occupiedSeats: 3,
      priceCents: stale.priceCents,
      status: stale.status,
      createdAt: stale.createdAt,
      updatedAt: new Date('2026-12-06T12:30:00.000Z'),
    });
    const repository = createRepository();
    vi.mocked(repository.findByIdForUpdate).mockResolvedValueOnce(stale);
    vi.mocked(repository.findById).mockResolvedValueOnce(current);

    await expect(
      createUseCase(repository).execute({
        principal: organizer,
        eventId: stale.id,
        capacity: 12,
      }),
    ).resolves.toMatchObject({
      capacity: 12,
      occupiedSeats: 3,
      availableSeats: 9,
    });
  });

  test('masks foreign and nonexistent events with the same not_found error', async () => {
    const foreign = createEvent();
    const repository = createRepository([foreign]);
    const useCase = createUseCase(repository);
    const foreignPrincipal = { ...organizer, id: 'organizer-b' };

    for (const eventId of [foreign.id, 'event-inexistent']) {
      await expect(
        useCase.execute({
          principal: foreignPrincipal,
          eventId,
          name: 'Não alterar',
        }),
      ).rejects.toMatchObject({
        code: 'not_found',
        status: 404,
        details: undefined,
      });
    }
    expect(repository.save).not.toHaveBeenCalled();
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
        name: 'Novo nome',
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
        name: 'Novo nome',
      }),
    ).rejects.toMatchObject({
      code: 'not_found',
      status: 404,
      details: undefined,
    });
    expect(repository.findByIdForUpdate).not.toHaveBeenCalled();
  });
});

function createUseCase(
  repository: EventRepository & {
    update: ReturnType<typeof vi.fn>;
    findByIdForUpdate: ReturnType<typeof vi.fn>;
  },
): UpdateEventUseCase {
  return new UpdateEventUseCase(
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

function createRepository(
  events: Event[] = [],
): EventRepository & {
  update: ReturnType<typeof vi.fn>;
  findByIdForUpdate: ReturnType<typeof vi.fn>;
} {
  return {
    findById: vi.fn(async (id) => events.find((event) => event.id === id) ?? null),
    findByIdForUpdate: vi.fn(
      async (id, ownerId) => events.find(
        (event) => event.id === id && event.ownerId === ownerId,
      ) ?? null,
    ),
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
