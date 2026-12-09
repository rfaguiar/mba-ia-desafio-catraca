import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  getTicketPurchase,
  listParticipantTickets,
  purchaseTicket,
  TicketApiError,
} from '../lib/ticket-api.js';

describe('ticket API browser client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('purchases through the same-origin BFF with a sanitized output', async () => {
    const ticket = {
      ticketId: 'ticket-1',
      code: 'K8P4N2Q7RT',
      eventId: 'event/with spaces',
      status: 'pending' as const,
      checkedIn: false,
      priceCents: 10_000,
      createdAt: '2027-01-10T18:00:00.000Z',
    };
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(ticket, { status: 202 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await purchaseTicket(
      'event/with spaces',
      '4000000000000001',
    );

    expect(result).toEqual(ticket);
    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('/api/events/event%2Fwith%20spaces/purchases');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
    expect(init.cache).toBe('no-store');
    expect(init.body).toBe(
      JSON.stringify({ cardNumber: '4000000000000001' }),
    );
    expect(new Headers(init.headers).get('content-type')).toBe(
      'application/json',
    );
  });

  test.each([
    [409, 'sold_out'],
    [422, 'invalid_request'],
    [404, 'event_not_available'],
  ])('preserves the stable purchase error %s', async (status, code) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({ error: code }, { status }),
      ),
    );

    const operation = purchaseTicket(
      'event-1',
      '4000000000000015',
    );

    await expect(operation).rejects.toBeInstanceOf(TicketApiError);
    await expect(operation).rejects.toMatchObject({
      status,
      code,
    });

  });

  test('rejects a successful purchase response that is not pending', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          ticketId: 'ticket-1',
          code: 'K8P4N2Q7RT',
          eventId: 'event-1',
          status: 'confirmed',
          checkedIn: false,
          priceCents: 10_000,
          createdAt: '2027-01-10T18:00:00.000Z',
        }, { status: 202 }),
      ),
    );

    await expect(
      purchaseTicket('event-1', '4000000000000001'),
    ).rejects.toMatchObject({
      status: 502,
      code: 'invalid_backend_response',
    });
  });

  test.each([200, 201])(
    'rejects purchase success status %s outside the 202 contract',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          Response.json({
            ticketId: 'ticket-1',
            code: 'K8P4N2Q7RT',
            eventId: 'event-1',
            status: 'pending',
            checkedIn: false,
            priceCents: 10_000,
            createdAt: '2027-01-10T18:00:00.000Z',
          }, { status }),
        ),
      );

      await expect(
        purchaseTicket('event-1', '4000000000000001'),
      ).rejects.toMatchObject({
        status: 502,
        code: 'invalid_backend_response',
      });
    },
  );

  test('reads a purchase through the authenticated production boundary', async () => {
    const ticket = {
      ticketId: 'ticket/1',
      code: 'K8P4N2Q7RT',
      eventId: 'event-1',
      status: 'confirmed' as const,
      checkedIn: false,
      priceCents: 10_000,
      createdAt: '2027-01-10T18:00:00.000Z',
    };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(ticket));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getTicketPurchase('ticket/1')).resolves.toEqual(ticket);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/tickets/ticket%2F1');
    expect(init.credentials).toBe('same-origin');
  });

  test('lists owned tickets through the same-origin BFF with an approved shape', async () => {
    const responseBody = {
      tickets: [
        {
          ticketId: 'ticket-1',
          code: 'K8P4N2Q7RT',
          status: 'confirmed',
          priceCents: 10_000,
          createdAt: '2027-01-10T18:00:00.000Z',
          event: {
            id: 'event-1',
            name: 'Jazz no Porão',
            startsAt: '2027-01-20T21:00:00.000Z',
            location: 'Rua das Artes, 100',
            ownerEmail: 'private@example.com',
          },
          participantId: 'participant-private',
          buyerEmail: 'buyer-private@example.com',
          jobId: 'job-private',
        },
      ],
    };
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(responseBody),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listParticipantTickets()).resolves.toEqual({
      tickets: [
        {
          ticketId: 'ticket-1',
          code: 'K8P4N2Q7RT',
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
    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('/api/me/tickets');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('same-origin');
    expect(init.cache).toBe('no-store');
  });

  test('preserves an empty owned ticket collection', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ tickets: [] })),
    );

    await expect(listParticipantTickets()).resolves.toEqual({ tickets: [] });
  });

  test.each([
    [202, 'invalid_backend_response', 502],
    [503, 'internal_error', 503],
  ])(
    'maps non-JSON status %s to a stable client error',
    async (responseStatus, code, errorStatus) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response('upstream unavailable', {
            status: responseStatus,
          }),
        ),
      );

      await expect(
        purchaseTicket('event-1', '4000000000000001'),
      ).rejects.toMatchObject({
        name: 'TicketApiError',
        status: errorStatus,
        code,
      });
    },
  );
});
