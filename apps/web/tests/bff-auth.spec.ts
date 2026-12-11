import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { GET, PATCH, POST } from '../app/api/[...path]/route.js';

const context = (path: string[]) => ({
  params: Promise.resolve({ path }),
});

describe('authentication BFF', () => {
  beforeEach(() => {
    vi.stubEnv('WEB_BASE_URL', 'http://127.0.0.1:3000');
    vi.stubEnv('BFF_BACKEND_URL', 'http://127.0.0.1:4000');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('forwards the session cookie only on the server', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(
        {
          user: {
            id: 'user-1',
            role: 'participant',
          },
        },
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const response = await GET(
      new Request('http://127.0.0.1:3000/api/auth/session', {
        headers: {
          host: '127.0.0.1:3000',
          cookie: 'catraca_session=opaque-token',
          authorization: 'Bearer browser-secret',
          'x-user-id': 'attacker',
        },
      }),
      context(['auth', 'session']),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: { id: 'user-1', role: 'participant' },
    });
    const [target, init] = fetchMock.mock.calls[0] as [
      URL,
      RequestInit,
    ];
    expect(target.href).toBe('http://127.0.0.1:4000/api/auth/session');
    const headers = new Headers(init.headers);
    expect(headers.get('cookie')).toBe(
      'catraca_session=opaque-token',
    );
    expect(headers.has('authorization')).toBe(false);
    expect(headers.has('x-user-id')).toBe(false);
  });

  test('preserves origin, status, body and Set-Cookie for login', async () => {
    const backendResponse = Response.json(
      { user: { id: 'user-1', role: 'participant' } },
      {
        status: 200,
        headers: {
          'set-cookie':
            'catraca_session=opaque-token; HttpOnly; SameSite=Lax; Path=/',
        },
      },
    );
    const fetchMock = vi.fn().mockResolvedValue(backendResponse);
    vi.stubGlobal('fetch', fetchMock);
    const response = await POST(
      new Request('http://127.0.0.1:3000/api/auth/login', {
        method: 'POST',
        headers: {
          host: '127.0.0.1:3000',
          origin: 'http://127.0.0.1:3000',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          email: 'participant@example.com',
          password: 'SenhaSegura123',
        }),
      }),
      context(['auth', 'login']),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain(
      'catraca_session=opaque-token',
    );
    expect(await response.json()).toEqual({
      user: { id: 'user-1', role: 'participant' },
    });
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('origin')).toBe('http://127.0.0.1:3000');
    expect(headers.get('content-type')).toBe('application/json');
  });

  test('forwards a ticket purchase without exposing backend details', async () => {
    const backendTicket = {
      ticketId: 'ticket-1',
      code: 'K8P4N2Q7RT',
      eventId: 'event-1',
      status: 'pending',
      checkedIn: false,
      priceCents: 10_000,
      createdAt: '2027-01-10T18:00:00.000Z',
    };
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(backendTicket, { status: 202 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const request = new Request(
      'http://127.0.0.1:3000/api/events/event-1/purchases',
      {
        method: 'POST',
        headers: {
          host: '127.0.0.1:3000',
          origin: 'http://127.0.0.1:3000',
          cookie:
            'tracking=public; catraca_session=opaque-token; preference=dark',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ cardNumber: '4000000000000001' }),
      },
    );

    const response = await POST(
      request,
      context(['events', 'event-1', 'purchases']),
    );

    expect(response.status).toBe(202);
    expect(await response.json()).toEqual(backendTicket);
    const [target, init] = fetchMock.mock.calls[0] as [
      URL,
      RequestInit,
    ];
    expect(target.href).toBe(
      'http://127.0.0.1:4000/api/events/event-1/purchases',
    );
    expect(new Headers(init.headers).get('cookie')).toBe(
      'catraca_session=opaque-token',
    );
    expect(new Headers(init.headers).get('origin')).toBe(
      'http://127.0.0.1:3000',
    );
    expect(await new Response(init.body).text()).toBe(
      JSON.stringify({ cardNumber: '4000000000000001' }),
    );
    expect(response.headers.get('location')).toBeNull();
  });

  test('forwards the owned ticket list with opaque status and body', async () => {
    const tickets = {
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
    };
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(tickets, { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await GET(
      new Request('http://127.0.0.1:3000/api/me/tickets', {
        headers: {
          host: '127.0.0.1:3000',
          cookie:
            'tracking=public; catraca_session=opaque-token; preference=dark',
          authorization: 'Bearer private-token',
        },
      }),
      context(['me', 'tickets']),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(tickets);
    const [target, init] = fetchMock.mock.calls[0] as [
      URL,
      RequestInit,
    ];
    expect(target.href).toBe('http://127.0.0.1:4000/api/me/tickets');
    const headers = new Headers(init.headers);
    expect(headers.get('cookie')).toBe('catraca_session=opaque-token');
    expect(headers.has('authorization')).toBe(false);
  });

  test.each([
    [409, 'sold_out'],
    [404, 'event_not_available'],
  ])('preserves purchase failure %s from the backend', async (status, code) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ error: code }, { status })),
    );

    const response = await POST(
      new Request('http://127.0.0.1:3000/api/events/event-1/purchases', {
        method: 'POST',
        headers: {
          host: '127.0.0.1:3000',
          origin: 'http://127.0.0.1:3000',
          cookie: 'catraca_session=opaque-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ cardNumber: '4000000000000001' }),
      }),
      context(['events', 'event-1', 'purchases']),
    );

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: code });
  });

  test('forwards event edits and strips unrelated cookies', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ id: 'event-1', capacity: 12 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await PATCH(
      new Request(
        'http://127.0.0.1:3000/api/organizer/events/event-1',
        {
          method: 'PATCH',
          headers: {
            host: '127.0.0.1:3000',
            origin: 'http://127.0.0.1:3000',
            cookie:
              'tracking=public; catraca_session=opaque-token; preference=dark',
            'content-type': 'application/json',
          },
          body: JSON.stringify({ capacity: 12 }),
        },
      ),
      context(['organizer', 'events', 'event-1']),
    );

    expect(response.status).toBe(200);
    const [target, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(target.href).toBe(
      'http://127.0.0.1:4000/api/organizer/events/event-1',
    );
    expect(new Headers(init.headers).get('cookie')).toBe(
      'catraca_session=opaque-token',
    );
    expect(new Headers(init.headers).get('origin')).toBe(
      'http://127.0.0.1:3000',
    );
    expect(init.method).toBe('PATCH');
    expect(await new Response(init.body).text()).toBe(
      JSON.stringify({ capacity: 12 }),
    );
  });

  test('forwards cancellation through the generic BFF unchanged', async () => {
    const cancellation = {
      eventId: 'event-1',
      status: 'cancelled',
      cancelledAt: '2027-01-10T18:00:00.000Z',
      refundedCount: 2,
      cancelledCount: 1,
      availableSeats: 0,
      revenueCents: 0,
      idempotent: false,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json(cancellation)),
    );

    const response = await POST(
      new Request(
        'http://127.0.0.1:3000/api/organizer/events/event-1/cancel',
        {
          method: 'POST',
          headers: {
            host: '127.0.0.1:3000',
            origin: 'http://127.0.0.1:3000',
            cookie: 'tracking=public; catraca_session=opaque-token',
            'content-type': 'application/json',
          },
          body: JSON.stringify({ confirmed: true }),
        },
      ),
      context(['organizer', 'events', 'event-1', 'cancel']),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(cancellation);
    const [target, init] = vi.mocked(fetch).mock.calls[0] as [
      URL,
      RequestInit,
    ];
    expect(target.href).toBe(
      'http://127.0.0.1:4000/api/organizer/events/event-1/cancel',
    );
    const headers = new Headers(init.headers);
    expect(headers.get('cookie')).toBe('catraca_session=opaque-token');
    expect(headers.get('origin')).toBe('http://127.0.0.1:3000');
    expect(await new Response(init.body).text()).toBe(
      JSON.stringify({ confirmed: true }),
    );
  });

  test('never returns the internal backend URL in a redirect', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: {
            location: 'http://127.0.0.1:4000/login?next=%2Forganizer',
          },
        }),
      ),
    );

    const response = await GET(
      new Request('http://127.0.0.1:3000/api/auth/session', {
        headers: { host: '127.0.0.1:3000' },
      }),
      context(['auth', 'session']),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(
      '/login?next=%2Forganizer',
    );
  });

  test('resolves a relative redirect against the backend request URL', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { location: '?view=compact' },
        }),
      ),
    );

    const response = await GET(
      new Request('http://127.0.0.1:3000/api/auth/session', {
        headers: { host: '127.0.0.1:3000' },
      }),
      context(['auth', 'session']),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(
      '/api/auth/session?view=compact',
    );
  });

  test('rejects a redirect to an external origin', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { location: 'https://attacker.example/phishing' },
        }),
      ),
    );

    const response = await GET(
      new Request('http://127.0.0.1:3000/api/auth/session', {
        headers: { host: '127.0.0.1:3000' },
      }),
      context(['auth', 'session']),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: 'backend_redirect_not_allowed',
    });
  });

  test('rejects a protocol-relative redirect path', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: {
            location:
              'http://127.0.0.1:3000//attacker.example/phishing',
          },
        }),
      ),
    );

    const response = await GET(
      new Request('http://127.0.0.1:3000/api/auth/session', {
        headers: { host: '127.0.0.1:3000' },
      }),
      context(['auth', 'session']),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: 'backend_redirect_not_allowed',
    });
  });

  test.each(['mailto:user@example.com', 'data:text/html,redirect'])(
    'rejects a non-HTTP redirect: %s',
    async (location) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(null, {
            status: 302,
            headers: { location },
          }),
        ),
      );

      const response = await GET(
        new Request('http://127.0.0.1:3000/api/auth/session', {
          headers: { host: '127.0.0.1:3000' },
        }),
        context(['auth', 'session']),
      );

      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({
        error: 'backend_redirect_not_allowed',
      });
    },
  );
});
