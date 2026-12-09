import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  getOrganizerEvent,
  listOrganizerEvents,
  listPublicEvents,
} from '../lib/event-api.server.js';

const cookie = 'catraca_session=opaque';

vi.mock('../lib/session.js', () => ({
  getSessionCookieHeader: vi.fn(async () => cookie),
}));

describe('event API server adapter', () => {
  beforeEach(() => {
    vi.stubEnv('BFF_BACKEND_URL', 'http://127.0.0.1:4000');
    vi.stubEnv('WEB_BASE_URL', 'http://127.0.0.1:3000');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('loads organizer events with the session cookie only on the server', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listOrganizerEvents()).resolves.toEqual([]);

    const [target, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(target.href).toBe('http://127.0.0.1:4000/api/organizer/events');
    expect(new Headers(init.headers).get('cookie')).toBe(cookie);
  });

  test('returns null when the backend neutrally hides an event', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({ error: 'not_found' }, { status: 404 }),
      ),
    );

    await expect(getOrganizerEvent('event-1')).resolves.toBeNull();
  });

  test('loads the public catalog without forwarding a session cookie', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json([
        {
          id: 'event-1',
          name: 'Jazz no Porão',
          startsAt: '2027-01-20T00:00:00.000Z',
          location: 'Rua das Artes, 100',
          priceCents: 10000,
          availableSeats: 8,
          ownerEmail: 'private@example.com',
          occupiedSeats: 2,
        },
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listPublicEvents()).resolves.toEqual([
      {
        id: 'event-1',
        name: 'Jazz no Porão',
        startsAt: '2027-01-20T00:00:00.000Z',
        location: 'Rua das Artes, 100',
        priceCents: 10000,
        availableSeats: 8,
      },
    ]);

    const [target, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(target.href).toBe('http://127.0.0.1:4000/api/events');
    expect(init.headers).toBeUndefined();
  });
});
