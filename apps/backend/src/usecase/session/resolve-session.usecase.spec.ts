import { describe, expect, test, vi } from 'vitest';
import { User } from '../../domain/identity/user.entity.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
import { Session } from '../../domain/session/session.entity.js';
import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import { ResolveSessionUseCase } from './resolve-session.usecase.js';

const rawToken = 'opaque-token';
const tokenHash = 'c'.repeat(64);
const user = User.restore({
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  passwordHash: '$argon2id$secret',
  role: 'organizer',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
});

describe('ResolveSessionUseCase', () => {
  test('resolves an active session to a secret-free principal', async () => {
    const session = restoreSession();
    const userRepository = createUserRepository(user);
    const useCase = createUseCase(session, userRepository);

    const principal = await useCase.execute({ token: rawToken });

    expect(principal).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'organizer',
    });
    expect(JSON.stringify(principal)).not.toMatch(
      /password|token|hash|secret/u,
    );
    expect(userRepository.findById).toHaveBeenCalledWith(user.id);
  });

  test('returns no principal for an unknown token', async () => {
    const useCase = createUseCase(null);

    await expect(
      useCase.execute({ token: rawToken }),
    ).resolves.toBeNull();
  });

  test('returns no principal for an expired session', async () => {
    const session = restoreSession({
      expiresAt: new Date('2020-01-01T00:01:00.000Z'),
    });
    const userRepository = createUserRepository(user);
    const useCase = createUseCase(session, userRepository);

    await expect(
      useCase.execute({ token: rawToken }),
    ).resolves.toBeNull();
    expect(userRepository.findById).not.toHaveBeenCalled();
  });

  test('returns no principal or second mutation for a revoked session', async () => {
    const session = restoreSession({
      revokedAt: new Date('2020-01-01T00:00:30.000Z'),
    });
    const sessionRepository = createSessionRepository(session);
    const userRepository = createUserRepository(user);
    const useCase = createUseCase(session, userRepository, sessionRepository);

    await expect(
      useCase.execute({ token: rawToken }),
    ).resolves.toBeNull();
    expect(sessionRepository.save).not.toHaveBeenCalled();
    expect(userRepository.findById).not.toHaveBeenCalled();
  });

  test('returns no principal when the persisted session owner is missing', async () => {
    const useCase = createUseCase(
      restoreSession(),
      createUserRepository(null),
    );

    await expect(
      useCase.execute({ token: rawToken }),
    ).resolves.toBeNull();
  });
});

function createUseCase(
  session: Session | null,
  userRepository: UserRepository = createUserRepository(null),
  sessionRepository: SessionRepository = createSessionRepository(session),
): ResolveSessionUseCase {
  return new ResolveSessionUseCase(
    sessionRepository,
    userRepository,
    createTokenGateway(),
  );
}

function createSessionRepository(session: Session | null): SessionRepository {
  return {
    findById: vi.fn(async () => session),
    findByTokenHash: vi.fn(async (hash) =>
      hash === tokenHash ? session : null,
    ),
    save: vi.fn(async () => undefined),
    revoke: vi.fn(async () => true),
    delete: vi.fn(async () => undefined),
  };
}

function createUserRepository(found: User | null): UserRepository {
  return {
    findById: vi.fn(async () => found),
    findByEmail: vi.fn(async () => null),
    save: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
  };
}

function createTokenGateway(): SessionTokenGateway {
  return {
    generate: vi.fn(() => rawToken),
    hash: vi.fn(() => tokenHash),
  };
}

function restoreSession(
  overrides: Partial<{
    expiresAt: Date;
    revokedAt: Date | null;
  }> = {},
): Session {
  return Session.restore({
    id: '123e4567-e89b-42d3-a456-426614174001',
    userId: user.id,
    tokenHash,
    createdAt: new Date('2020-01-01T00:00:00.000Z'),
    expiresAt: overrides.expiresAt ?? new Date('2100-01-01T00:00:00.000Z'),
    revokedAt: overrides.revokedAt ?? null,
  });
}
