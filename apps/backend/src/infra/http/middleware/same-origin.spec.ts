import { describe, expect, test } from 'vitest';
import { SameOriginMiddleware } from './same-origin.js';
import type { HttpRequest } from '../types.js';

function request(origin: string | undefined): HttpRequest {
  return {
    method: 'POST',
    path: '/api/auth/login',
    params: {},
    query: {},
    body: {},
    headers: origin ? { origin } : {},
  };
}

describe('SameOriginMiddleware', () => {
  const middleware = new SameOriginMiddleware(
    'https://catraca.example',
  );

  test('accepts the configured web origin', () => {
    expect(() =>
      middleware.assertAllowed(request('https://catraca.example')),
    ).not.toThrow();
  });

  test.each([
    ['missing origin', undefined],
    ['foreign origin', 'https://attacker.example'],
    ['scheme mismatch', 'http://catraca.example'],
    ['port mismatch', 'https://catraca.example:444'],
  ])('rejects a %s', (_name, origin) => {
    expect(() => middleware.assertAllowed(request(origin))).toThrow(
      expect.objectContaining({ code: 'invalid_origin', status: 403 }),
    );
  });
});
