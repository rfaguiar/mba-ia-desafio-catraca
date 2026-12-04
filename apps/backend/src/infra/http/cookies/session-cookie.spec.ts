import { describe, expect, test } from 'vitest';
import { clearSessionCookie, createSessionCookie } from './session-cookie.js';

describe('session cookie', () => {
  test('marks cookies secure only when configured', () => {
    expect(
      createSessionCookie('token', {
        name: 'catraca_session',
        maxAgeSeconds: 604_800,
        secure: true,
      }),
    ).toContain('; Secure');
    expect(
      clearSessionCookie({
        name: 'catraca_session',
        maxAgeSeconds: 604_800,
        secure: false,
      }),
    ).not.toContain('; Secure');
  });
});
