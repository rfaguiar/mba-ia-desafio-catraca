import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  listParticipantTicketsOnServer,
} from '../lib/ticket-api.server.js';

vi.mock('../lib/session.js', () => ({
  getSessionCookieHeader: vi.fn(async () => 'catraca_session=opaque'),
}));

describe('ticket API server adapter', () => {
  beforeEach(() => {
    vi.stubEnv('BFF_BACKEND_URL', 'http://127.0.0.1:4000');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('loads the owned ticket collection with the server session cookie', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        tickets: [
          {
            ticketId: 'ticket-1',
            code: 'F05OWN001',
            status: 'confirmed',
            priceCents: 10_000,
            createdAt: '2027-01-10T18:00:00.000Z',
            event: {
              id: 'event-1',
              name: 'Jazz no Porão',
              startsAt: '2027-01-20T21:00:00.000Z',
              location: 'Rua das Artes, 100',
              ownerId: 'private-owner',
            },
            participantId: 'private-participant',
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listParticipantTicketsOnServer()).resolves.toEqual({
      tickets: [
        {
          ticketId: 'ticket-1',
          code: 'F05OWN001',
          status: 'confirmed',
          priceCents: 10_000,
          createdAt: '2027-01-10T18:00:00.000Z',
          event: {
            id: 'event-1',
            name: 'Jazz no Porão',
            startsAt: '2027-01-20T21:00:00.000Z',
            location: 'Rua das Artes, 100',
          },
        },
      ],
    });

    const [target, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(target.href).toBe('http://127.0.0.1:4000/api/me/tickets');
    expect(new Headers(init.headers).get('cookie')).toBe(
      'catraca_session=opaque',
    );
    expect(init.cache).toBe('no-store');
  });

  test.each([401, 403])(
    'preserves the stable %s ticket-list boundary',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          Response.json(
            { error: status === 401 ? 'unauthenticated' : 'forbidden' },
            { status },
          ),
        ),
      );

      await expect(listParticipantTicketsOnServer()).rejects.toMatchObject({
        status,
        code: status === 401 ? 'unauthenticated' : 'forbidden',
      });
    },
  );
});
