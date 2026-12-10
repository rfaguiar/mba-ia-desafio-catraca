import { describe, expect, test } from 'vitest';
import {
  EventNotOperableError,
  EventStartNotInFutureError,
} from './errors.js';
import { Event } from './event.entity.js';

const ownerId = '123e4567-e89b-42d3-a456-426614174000';
const now = new Date('2026-12-06T12:00:00.000Z');

describe('Event', () => {
  test('creates a valid draft owned by the organizer', () => {
    const event = Event.create({
      ownerId,
      name: '  Jazz no Porão  ',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      location: '  Rua das Artes, 100  ',
      capacity: 80,
      priceCents: 10000,
      now,
    });

    expect(event).toMatchObject({
      ownerId,
      name: 'Jazz no Porão',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      location: 'Rua das Artes, 100',
      capacity: 80,
      occupiedSeats: 0,
      availableSeats: 80,
      priceCents: 10000,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    });
    expect(event.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  test.each([
    new Date('2026-12-06T11:59:59.999Z'),
    new Date('2026-12-06T12:00:00.000Z'),
  ])('rejects a start not in the future: %s', (startsAt) => {
    expect(() =>
      Event.create({
        ownerId,
        name: 'Evento',
        startsAt,
        location: 'Local válido',
        capacity: 10,
        priceCents: 10000,
        now,
      }),
    ).toThrow(EventStartNotInFutureError);
  });

  test('restores trusted persisted state without rerunning creation rules', () => {
    const event = Event.restore({
      id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      ownerId,
      name: 'Publicado',
      startsAt: new Date('2025-01-01T00:00:00.000Z'),
      location: 'Persistido',
      capacity: 10,
      occupiedSeats: 3,
      priceCents: 12000,
      status: 'published',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-02T00:00:00.000Z'),
    });

    expect(event).toMatchObject({
      id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      ownerId,
      status: 'published',
      occupiedSeats: 3,
      availableSeats: 7,
      priceCents: 12000,
    });
  });

  test('updates all accepted values while preserving ownership and occupancy', () => {
    const event = createEvent();
    event.update({
      name: 'Jazz reformulado',
      startsAt: new Date('2026-12-21T21:00:00.000Z'),
      location: 'Novo local',
      capacity: 12,
      priceCents: 12000,
      now: new Date('2026-12-06T13:00:00.000Z'),
    });

    expect(event).toMatchObject({
      ownerId,
      name: 'Jazz reformulado',
      startsAt: new Date('2026-12-21T21:00:00.000Z'),
      location: 'Novo local',
      capacity: 12,
      occupiedSeats: 0,
      availableSeats: 12,
      priceCents: 12000,
      updatedAt: new Date('2026-12-06T13:00:00.000Z'),
    });
  });

  test('keeps every original value when one update value is invalid', () => {
    const event = createEvent();

    expect(() =>
      event.update({
        name: 'Nome que não deve persistir',
        startsAt: new Date('2026-12-05T21:00:00.000Z'),
        now,
      }),
    ).toThrow(EventStartNotInFutureError);
    expect(event).toMatchObject({
      name: 'Evento',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      location: 'Local válido',
      capacity: 10,
      occupiedSeats: 0,
      priceCents: 10000,
      updatedAt: now,
    });
  });

  test('accepts increased capacity while preserving occupied seats', () => {
    const event = restoreOccupiedEvent();

    event.update({
      capacity: 12,
      now,
    });

    expect(event).toMatchObject({
      capacity: 12,
      occupiedSeats: 3,
      availableSeats: 9,
    });
  });

  test('rejects capacity below occupied seats without mutation', () => {
    const event = restoreOccupiedEvent();

    expect(() =>
      event.update({
        capacity: 2,
        now,
      }),
    ).toThrow(expect.objectContaining({
      code: 'capacity_below_occupied',
      details: { minCapacity: 3 },
    }));
    expect(event).toMatchObject({
      capacity: 10,
      occupiedSeats: 3,
      availableSeats: 7,
    });
  });

  test('publishes a draft explicitly and preserves the published state', () => {
    const event = createEvent();
    const publishedAt = new Date('2026-12-06T13:00:00.000Z');

    event.publish(publishedAt);

    expect(event).toMatchObject({
      status: 'published',
      updatedAt: publishedAt,
    });
  });

  test.each(['published', 'cancelled'])(
    'rejects publication from %s without mutation',
    (status) => {
      const event = Event.restore({
        id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
        ownerId,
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

      expect(() =>
        event.publish(new Date('2026-12-06T13:00:00.000Z')),
      ).toThrow(EventNotOperableError);
      expect(event).toMatchObject({
        status,
        updatedAt: now,
      });
    },
  );

  test('cancels a published event irreversibly and clears occupancy', () => {
    const event = restoreOccupiedEvent();
    const cancelledAt = new Date('2026-12-06T13:00:00.000Z');

    event.cancel(cancelledAt);

    expect(event).toMatchObject({
      status: 'cancelled',
      occupiedSeats: 0,
      availableSeats: 0,
      cancelledAt,
      updatedAt: cancelledAt,
    });
    expect(() => event.cancel(new Date('2026-12-06T14:00:00.000Z'))).toThrow(
      EventNotOperableError,
    );
  });

  test('does not cancel a draft event', () => {
    const event = createEvent();

    expect(() => event.cancel(new Date('2026-12-06T13:00:00.000Z'))).toThrow(
      EventNotOperableError,
    );
    expect(event).toMatchObject({
      status: 'draft',
      occupiedSeats: 0,
      cancelledAt: null,
      updatedAt: now,
    });
  });

  test('rejects an invalid cancellation instant without mutation', () => {
    const event = restoreOccupiedEvent();

    expect(() => event.cancel(new Date('invalid'))).toThrow();
    expect(event).toMatchObject({
      status: 'published',
      occupiedSeats: 3,
      availableSeats: 7,
      cancelledAt: null,
      updatedAt: now,
    });
  });

  test('cannot be serialized as an entity', () => {
    const event = createEvent();

    expect(() => JSON.stringify(event)).toThrow(
      'Do not serialize Event directly. Use an application DTO.',
    );
  });
});

function createEvent(): Event {
  return Event.create({
    ownerId,
    name: 'Evento',
    startsAt: new Date('2026-12-20T21:00:00.000Z'),
    location: 'Local válido',
    capacity: 10,
    priceCents: 10000,
    now,
  });
}

function restoreOccupiedEvent(): Event {
  return Event.restore({
    id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
    ownerId,
    name: 'Evento ocupado',
    startsAt: new Date('2026-12-20T21:00:00.000Z'),
    location: 'Local válido',
    capacity: 10,
    occupiedSeats: 3,
    priceCents: 10000,
    status: 'published',
    createdAt: now,
    updatedAt: now,
  });
}
