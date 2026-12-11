import { beforeEach, expect, test, vi } from 'vitest';
import { getSessionCookieHeader } from './session';
import { getOperationalPanel } from './operational-panel-api.server';

vi.mock('./session', () => ({
  getSessionCookieHeader: vi.fn(),
}));

const session = vi.mocked(getSessionCookieHeader);

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  session.mockReset();
  vi.stubEnv('WEB_BASE_URL', 'http://127.0.0.1:3000/');
  vi.stubEnv('BFF_BACKEND_URL', 'http://127.0.0.1:4000');
});

test('loads the encoded panel with the trusted session and web origin', async () => {
  session.mockResolvedValue('catraca_session=opaque');
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      eventId: 'event/id',
      eventStatus: 'published',
      confirmed: 2,
      pending: 1,
      checkIns: 1,
      availableSeats: 7,
      revenueCents: 22_000,
      refunded: 1,
      checkedAt: '2026-12-10T12:00:00.000Z',
    }),
  );
  vi.stubGlobal('fetch', fetchMock);

  await expect(getOperationalPanel('event/id')).resolves.toMatchObject({
    eventId: 'event/id',
  });
  const [target, init] = fetchMock.mock.calls[0]!;
  expect(String(target)).toBe(
    'http://127.0.0.1:4000/api/organizer/events/event%2Fid/dashboard',
  );
  expect(init?.headers).toEqual({
    cookie: 'catraca_session=opaque',
    origin: 'http://127.0.0.1:3000',
  });
});

test('returns null for missing session or neutral backend not found', async () => {
  session.mockResolvedValue('');
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  await expect(getOperationalPanel('missing')).resolves.toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();

  session.mockResolvedValue('catraca_session=opaque');
  fetchMock.mockResolvedValue(
    Response.json({ error: 'not_found' }, { status: 404 }),
  );
  await expect(getOperationalPanel('missing')).resolves.toBeNull();
});

test('fails closed for non-neutral backend errors', async () => {
  session.mockResolvedValue('catraca_session=opaque');
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ error: 'internal_error' }, { status: 500 }),
    ),
  );

  await expect(getOperationalPanel('event-id')).rejects.toThrow(
    'Operational panel request failed: 500',
  );
});
