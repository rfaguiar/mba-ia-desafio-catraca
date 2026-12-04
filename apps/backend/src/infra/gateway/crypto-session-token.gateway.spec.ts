import { describe, expect, test } from 'vitest';
import { CryptoSessionTokenGateway } from './crypto-session-token.gateway.js';

describe('CryptoSessionTokenGateway', () => {
  test('generates opaque 256-bit tokens without persisting the raw value', () => {
    const gateway = new CryptoSessionTokenGateway();
    const first = gateway.generate();
    const second = gateway.generate();

    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(first).not.toBe(second);
  });

  test('derives a stable lowercase sha256 hash from a raw token', () => {
    const gateway = new CryptoSessionTokenGateway();
    const rawToken = 'opaque-token-value';

    const hash = gateway.hash(rawToken);

    expect(hash).toMatch(/^[a-f0-9]{64}$/u);
    expect(gateway.hash(rawToken)).toBe(hash);
    expect(hash).not.toContain(rawToken);
  });
});
