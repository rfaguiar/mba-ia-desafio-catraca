import { describe, expect, test, vi } from 'vitest';
import type { Event } from '../../domain/event/event.entity.js';
import type { EventRepository } from '../../domain/event/event.repository.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { CreateEventUseCase } from './create-event.usecase.js';
import { AuthorizeEventMutationUseCase } from './authorize-event-mutation.usecase.js';

const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

describe('CreateEventUseCase', () => {
  test('creates and persists a draft for the trusted organizer', async () => {
    const events: Event[] = [];
    const repository = createRepository(events);
    const useCase = createUseCase(repository);

    const output = await useCase.execute({
      principal: organizer,
      name: 'Jazz no Porão',
      startsAt: '2026-12-20T21:00:00.000Z',
      location: 'Rua das Artes, 100',
      capacity: 80,
      priceCents: 10000,
    });

    expect(repository.save).toHaveBeenCalledOnce();
    expect(events).toHaveLength(1);
    expect(output).toEqual({
      id: events[0]?.id,
      name: 'Jazz no Porão',
      startsAt: '2026-12-20T21:00:00.000Z',
      location: 'Rua das Artes, 100',
      capacity: 80,
      occupiedSeats: 0,
      availableSeats: 80,
      priceCents: 10000,
      status: 'draft',
      managementUrl: `/organizer/events/${events[0]?.id}`,
    });
    expect(events[0]?.ownerId).toBe(organizer.id);
  });

  test('rejects a visitor as unauthenticated', async () => {
    const repository = createRepository();
    const useCase = createUseCase(repository);

    await expect(
      useCase.execute({
        principal: null,
        name: 'Evento',
        startsAt: '2026-12-20T21:00:00.000Z',
        location: 'Local válido',
        capacity: 10,
        priceCents: 10000,
      }),
    ).rejects.toMatchObject({
      code: 'unauthenticated',
      status: 401,
    });
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('rejects a participant as forbidden', async () => {
    const repository = createRepository();
    const useCase = createUseCase(repository);

    await expect(
      useCase.execute({
        principal: { ...organizer, role: 'participant' },
        name: 'Evento',
        startsAt: '2026-12-20T21:00:00.000Z',
        location: 'Local válido',
        capacity: 10,
        priceCents: 10000,
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      status: 403,
    });
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('rejects an invalid start without persistence', async () => {
    const repository = createRepository();
    const useCase = createUseCase(repository);

    await expect(
      useCase.execute({
        principal: organizer,
        name: 'Evento',
        startsAt: '2026-12-06T12:00:00.000Z',
        location: 'Local válido',
        capacity: 10,
        priceCents: 10000,
      }),
    ).rejects.toMatchObject({
      code: 'event_start_not_in_future',
      status: 422,
    });
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('ignores owner, status and occupied data supplied outside the DTO', async () => {
    const events: Event[] = [];
    const useCase = createUseCase(createRepository(events));

    await useCase.execute({
      principal: organizer,
      ownerId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      status: 'published',
      occupiedSeats: 99,
      name: 'Evento',
      startsAt: '2026-12-20T21:00:00.000Z',
      location: 'Local válido',
      capacity: 10,
      priceCents: 10000,
    } as Parameters<typeof useCase.execute>[0]);

    expect(events[0]).toMatchObject({
      ownerId: organizer.id,
      status: 'draft',
      occupiedSeats: 0,
    });
  });
});

function createRepository(events: Event[] = []): EventRepository {
  return {
    findById: vi.fn(async (id) => events.find((event) => event.id === id) ?? null),
    findByIdForUpdate: vi.fn(async () => null),
    save: vi.fn(async (event) => {
      events.push(event);
    }),
    update: vi.fn(async () => undefined),
    delete: vi.fn(async (id) => {
      const index = events.findIndex((event) => event.id === id);
      if (index >= 0) events.splice(index, 1);
    }),
  };
}

function createUseCase(repository: EventRepository): CreateEventUseCase {
  return new CreateEventUseCase(
    repository,
    () => new Date('2026-12-06T12:00:00.000Z'),
    new AuthorizeEventMutationUseCase(),
  );
}
