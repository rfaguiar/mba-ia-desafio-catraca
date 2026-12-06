import { afterEach, describe, expect, test, vi } from 'vitest';
import {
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
      expect(new Headers(init.headers).get('content-type')).toBe(
        'application/json',
      );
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
