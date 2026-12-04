import { describe, expect, test, vi } from 'vitest';
import { Session } from '../../domain/session/session.entity.js';
import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import { RevokeSessionUseCase } from './revoke-session.usecase.js';

const tokenHash = '1'.repeat(64);

describe('RevokeSessionUseCase', () => {
  test('revokes the current session once', async () => {
    const session = activeSession();
    const repository = createRepository(session);
    const useCase = createUseCase(repository);

    await useCase.execute({ token: 'opaque-token' });

    expect(repository.revoke).toHaveBeenCalledOnce();
    expect(repository.revoke).toHaveBeenCalledWith(
      session.id,
      expect.any(Date),
    );
  });

  test('is idempotent for unknown and already revoked sessions', async () => {
    const repository = createRepository(null);
    const unknown = createUseCase(repository);
    await expect(
      unknown.execute({ token: 'unknown-token' }),
    ).resolves.toBeUndefined();

    const revoked = activeSession();
    revoked.revoke(new Date());
    const revokedRepository = createRepository(revoked);
    await expect(
      createUseCase(revokedRepository).execute({ token: 'opaque-token' }),
    ).resolves.toBeUndefined();
    expect(repository.revoke).not.toHaveBeenCalled();
    expect(revokedRepository.revoke).not.toHaveBeenCalled();
  });
});

function createUseCase(
  repository: SessionRepository,
): RevokeSessionUseCase {
  return new RevokeSessionUseCase(repository, createTokenGateway());
}

function createTokenGateway(): SessionTokenGateway {
  return {
    generate: vi.fn(() => 'opaque-token'),
    hash: vi.fn(() => tokenHash),
  };
}

function createRepository(session: Session | null): SessionRepository {
  return {
    findById: vi.fn(async () => session),
    findByTokenHash: vi.fn(async () => session),
    save: vi.fn(async () => undefined),
    revoke: vi.fn(async () => true),
    delete: vi.fn(async () => undefined),
  };
}

function activeSession(): Session {
  return Session.create({
    userId: '123e4567-e89b-42d3-a456-426614174000',
    tokenHash,
    ttlSeconds: 604_800,
  });
}
