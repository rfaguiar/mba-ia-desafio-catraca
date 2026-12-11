import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  cancelEvent,
  createEvent,
  publishEvent,
  updateEvent,
} from '../lib/event-api.js';

describe('event API browser client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test.each([
    [
      'creates',
      () => createEvent(validPayload),
      '/api/organizer/events',
      'POST',
    ],
    [
      'updates',
      () => updateEvent('event-1', { capacity: 12 }),
      '/api/organizer/events/event-1',
      'PATCH',
    ],
    [
      'publishes',
      () => publishEvent('event-1'),
      '/api/organizer/events/event-1/publish',
      'POST',
    ],
  ] as const)(
    '%s through the same-origin BFF',
    async (_label, operation, path, method) => {
      const fetchMock = vi.fn().mockResolvedValue(
        Response.json(eventOutput, { status: 200 }),
      );
      vi.stubGlobal('fetch', fetchMock);

      await operation();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [
        string,
        RequestInit,
      ];
      expect(url).toBe(path);
      expect(init.method).toBe(method);
      expect(init.credentials).toBe('same-origin');
      const contentType = new Headers(init.headers).get('content-type');
      if (method === 'POST' && path.endsWith('/publish')) {
        expect(contentType).toBeNull();
        expect(init.body).toBeUndefined();
      } else {
        expect(contentType).toBe('application/json');
      }
    },
  );

  test('preserves field errors for the form boundary', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: 'invalid_request',
            fields: { startsAt: 'Use uma data futura' },
          },
          { status: 422 },
        ),
      ),
    );

    const result = createEvent(validPayload);

    await expect(result).rejects.toMatchObject({
      name: 'EventApiError',
      status: 422,
      code: 'invalid_request',
      fields: { startsAt: 'Use uma data futura' },
    });
  });

  test('cancels an event with explicit confirmation and exact output', async () => {
    const cancellation = {
        eventId: 'event-1',
        status: 'cancelled',
        cancelledAt: '2027-01-10T18:00:00.000Z',
        refundedCount: 2,
        cancelledCount: 1,
        availableSeats: 0,
        revenueCents: 0,
        idempotent: false,
    } as const;
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(cancellation),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(cancelEvent('event 1')).resolves.toEqual(cancellation);

    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('/api/organizer/events/event%201/cancel');
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    expect(new Headers(init.headers).get('content-type')).toBe(
      'application/json',
    );
    expect(init.body).toBe(JSON.stringify({ confirmed: true }));
  });

  test('preserves cancellation errors exactly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          { error: 'event_not_operable' },
          { status: 409 },
        ),
      ),
    );

    await expect(cancelEvent('event-1')).rejects.toMatchObject({
      name: 'EventApiError',
      status: 409,
      code: 'event_not_operable',
      fields: {},
    });
  });

  test.each([
    { ...cancellationOutput, status: 'published' },
    { ...cancellationOutput, refundedCount: -1 },
    { ...cancellationOutput, availableSeats: 1 },
    { ...cancellationOutput, cancelledAt: 'invalid' },
  ])('rejects an invalid cancellation response', async (body) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json(body)),
    );

    await expect(cancelEvent('event-1')).rejects.toMatchObject({
      status: 502,
      code: 'invalid_backend_response',
    });
  });

  test('preserves terminal status in defensive catalog output', async () => {
    const { readPublicEvents } = await import('../lib/event-api.js');

    expect(readPublicEvents([{
      ...cancellationOutput,
      id: 'event-1',
      name: 'Evento terminal',
      startsAt: '2027-01-20T21:00:00.000Z',
      location: 'Sala A',
      priceCents: 10_000,
    }])).toEqual([{
      id: 'event-1',
      name: 'Evento terminal',
      startsAt: '2027-01-20T21:00:00.000Z',
      location: 'Sala A',
      priceCents: 10_000,
      availableSeats: 0,
      status: 'cancelled',
    }]);
  });

  test('preserves the capacity conflict minimum', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: 'capacity_below_occupied',
            minCapacity: 3,
          },
          { status: 409 },
        ),
      ),
    );

    await expect(
      updateEvent('event-1', { capacity: 2 }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'capacity_below_occupied',
      minCapacity: 3,
    });
  });
});

const validPayload = {
  name: 'Jazz no Porão',
  startsAt: '2027-01-20T21:00:00.000Z',
  location: 'Rua das Artes, 100',
  capacity: 10,
  priceCents: 10000,
};

const eventOutput = {
  id: 'event-1',
  ...validPayload,
  occupiedSeats: 0,
  availableSeats: 10,
  status: 'draft',
  managementUrl: '/organizer/events/event-1',
};

const cancellationOutput = {
  eventId: 'event-1',
  status: 'cancelled',
  cancelledAt: '2027-01-10T18:00:00.000Z',
  refundedCount: 1,
  cancelledCount: 1,
  availableSeats: 0,
  revenueCents: 0,
  idempotent: false,
};
