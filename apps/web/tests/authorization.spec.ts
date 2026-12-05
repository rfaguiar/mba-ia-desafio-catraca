import { afterEach, describe, expect, test, vi } from 'vitest';
import { getAuthorizationResources } from '../lib/authorization.js';

vi.mock('../lib/session.js', () => ({
  getSessionCookieHeader: vi.fn(async () => 'catraca_session=opaque'),
}));

describe('authorization resource query', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('reports an unavailable probe as a non-fatal state', async () => {
    vi.stubEnv('BFF_BACKEND_URL', 'http://127.0.0.1:4000');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({ error: 'not_found' }, { status: 404 }),
      ),
    );

    await expect(getAuthorizationResources()).resolves.toBeNull();
  });
});
