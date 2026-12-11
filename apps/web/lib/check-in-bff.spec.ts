import { afterEach, expect, test, vi } from 'vitest';
import { POST } from '../app/api/organizer/events/[eventId]/check-ins/route';
import { GET } from '../app/api/organizer/events/[eventId]/dashboard/route';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('forwards check-in and dashboard same-origin with only the session cookie', async () => {
  vi.stubEnv('WEB_BASE_URL', 'http://127.0.0.1:3000/');
  vi.stubEnv('BFF_BACKEND_URL', 'http://127.0.0.1:4000');
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Entrada liberada' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ confirmed: 2 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
  vi.stubGlobal('fetch', fetchMock);
  const context = {
    params: Promise.resolve({
      eventId: '00000000-0000-4000-8000-000000007001',
    }),
  };

  const post = await POST(
    new Request(
      'http://127.0.0.1:3000/api/organizer/events/id/check-ins',
      {
        method: 'POST',
        headers: {
          host: '127.0.0.1:3000',
          origin: 'http://127.0.0.1:3000',
          cookie: 'tracking=secret; catraca_session=opaque; ignored=1',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ code: 'F07UNUSED1' }),
      },
    ),
    context,
  );
  const get = await GET(
    new Request(
      'http://127.0.0.1:3000/api/organizer/events/id/dashboard',
      {
        headers: {
          host: '127.0.0.1:3000',
          cookie: 'catraca_session=opaque',
        },
      },
    ),
    context,
  );

  expect(post.status).toBe(200);
  expect(get.status).toBe(200);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [postTarget, postInit] = fetchMock.mock.calls[0]!;
  expect(String(postTarget)).toBe(
    'http://127.0.0.1:4000/api/organizer/events/00000000-0000-4000-8000-000000007001/check-ins',
  );
  expect(new Headers(postInit?.headers).get('cookie')).toBe(
    'catraca_session=opaque',
  );
  expect(new Headers(postInit?.headers).get('origin')).toBe(
    'http://127.0.0.1:3000',
  );
  const [, getInit] = fetchMock.mock.calls[1]!;
  expect(new Headers(getInit?.headers).get('origin')).toBe(
    'http://127.0.0.1:3000',
  );
});
