import { describe, expect, test } from 'vitest';
import {
  SessionExpiredError,
  SessionNotFoundError,
  SessionRevokedError,
} from './errors.js';
import { Session } from './session.entity.js';

const userId = '123e4567-e89b-42d3-a456-426614174000';
const tokenHash = 'a'.repeat(64);
const createdAt = new Date('2026-12-04T12:00:00.000Z');

describe('Session', () => {
  test('creates an active opaque session with an absolute expiration', () => {
    const session = Session.create({
      userId,
      tokenHash,
      ttlSeconds: 604_800,
      createdAt,
    });

    expect(session.userId).toBe(userId);
    expect(session.tokenHash).toBe(tokenHash);
    expect(session.expiresAt).toEqual(
      new Date('2026-12-11T12:00:00.000Z'),
    );
    expect(session.isActiveAt(createdAt)).toBe(true);
    expect(session.revokedAt).toBeNull();
  });

  test('expires exactly at the absolute expiration boundary', () => {
    const session = Session.create({
      userId,
      tokenHash,
      ttlSeconds: 60,
      createdAt,
    });

    expect(
      session.isActiveAt(new Date('2026-12-04T12:00:59.999Z')),
    ).toBe(true);
    expect(session.isActiveAt(new Date('2026-12-04T12:01:00.000Z'))).toBe(
      false,
    );
  });

  test('is inactive before creation and for an invalid clock', () => {
    const session = Session.create({
      userId,
      tokenHash,
      ttlSeconds: 60,
      createdAt,
    });

    expect(
      session.isActiveAt(new Date('2026-12-04T11:59:59.999Z')),
    ).toBe(false);
    expect(session.isActiveAt(new Date('invalid'))).toBe(false);
  });

  test('revokes once and remains inactive afterward', () => {
    const session = Session.create({
      userId,
      tokenHash,
      ttlSeconds: 60,
      createdAt,
    });
    const revokedAt = new Date('2026-12-04T12:00:10.000Z');

    session.revoke(revokedAt);
    session.revoke(new Date('2026-12-04T12:00:20.000Z'));

    expect(session.revokedAt).toEqual(revokedAt);
    expect(session.isActiveAt(revokedAt)).toBe(false);
  });

  test('rejects revocation before creation', () => {
    const session = Session.create({
      userId,
      tokenHash,
      ttlSeconds: 60,
      createdAt,
    });

    expect(() =>
      session.revoke(new Date('2026-12-04T11:59:59.999Z')),
    ).toThrowError('Session expiration must follow its creation');
    expect(session.revokedAt).toBeNull();
  });

  test('rejects non-positive ttl and invalid expiration persistence', () => {
    expect(() =>
      Session.create({
        userId,
        tokenHash,
        ttlSeconds: 0,
        createdAt,
      }),
    ).toThrowError('Session expiration must follow its creation');
    expect(() =>
      Session.restore({
        id: '123e4567-e89b-42d3-a456-426614174001',
        userId,
        tokenHash,
        createdAt,
        expiresAt: createdAt,
        revokedAt: null,
      }),
    ).toThrowError('Session expiration must follow its creation');
  });

  test('does not expose token material through entity serialization', () => {
    const session = Session.create({
      userId,
      tokenHash,
      ttlSeconds: 60,
      createdAt,
    });

    expect(() => JSON.stringify(session)).toThrow(
      'Do not serialize Session directly',
    );
  });

  test('models neutral errors for absent and inactive sessions', () => {
    for (const error of [
      new SessionNotFoundError(),
      new SessionExpiredError(),
      new SessionRevokedError(),
    ]) {
      expect(error).toMatchObject({
        code: 'unauthenticated',
        status: 401,
      });
    }
  });
});
