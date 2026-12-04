import { describe, expect, test, vi } from 'vitest';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';
import { User } from '../../domain/identity/user.entity.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
import type { Session } from '../../domain/session/session.entity.js';
import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import { RegisterParticipantUseCase } from './register-participant.usecase.js';

function createRepository(users: User[] = []): UserRepository {
  return {
    findByEmail: vi.fn(async (email) =>
      users.find((user) => user.email === email) ?? null,
    ),
    findById: vi.fn(async () => null),
    save: vi.fn(async (user) => {
      users.push(user);
    }),
    delete: vi.fn(async () => undefined),
  };
}

function createHasher(): PasswordHasherGateway {
  return {
    hash: vi.fn(async () => '$argon2id$hashed'),
    verify: vi.fn(async () => false),
    verifyDummy: vi.fn(async () => false),
  };
}

function createSessionRepository(
  sessions: Session[] = [],
): SessionRepository {
  return {
    findByTokenHash: vi.fn(async (tokenHash) =>
      sessions.find((session) => session.tokenHash === tokenHash) ?? null,
    ),
    findById: vi.fn(async (id) =>
      sessions.find((session) => session.id === id) ?? null,
    ),
    save: vi.fn(async (session) => {
      sessions.push(session);
    }),
    revoke: vi.fn(async () => true),
    delete: vi.fn(async () => undefined),
  };
}

function createTokenGateway(): SessionTokenGateway {
  return {
    generate: vi.fn(() => 'opaque-session-token'),
    hash: vi.fn(() => 'b'.repeat(64)),
  };
}

describe('RegisterParticipantUseCase', () => {
  test('rejects a normalized duplicate email without replacing the account', async () => {
    const existing = User.restore({
      id: '123e4567-e89b-42d3-a456-426614174000',
      name: 'Pessoa Existente',
      email: 'nova-pessoa@example.com',
      passwordHash: '$argon2id$existing',
      role: 'participant',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const repository = createRepository([existing]);
    const useCase = createUseCase({ repository });

    await expect(
      useCase.execute({
        name: 'Nova Pessoa',
        email: ' NOVA-PESSOA@EXAMPLE.COM ',
        password: 'SenhaSegura123',
      }),
    ).rejects.toMatchObject({
      code: 'email_taken',
      status: 409,
    });
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('keeps participant role when persistence caller supplies extra data', async () => {
    const users: User[] = [];
    const useCase = createUseCase({
      repository: createRepository(users),
    });

    const output = await useCase.execute(
      {
        name: 'Nova Pessoa',
        email: 'nova-pessoa@example.com',
        password: 'SenhaSegura123',
        role: 'organizer',
      } as Parameters<typeof useCase.execute>[0],
    );

    expect(output.user.role).toBe('participant');
    expect(users[0]?.role).toBe('participant');
  });

  test('does not persist a partial account when hashing fails', async () => {
    const repository = createRepository();
    const hasher = createHasher();
    vi.mocked(hasher.hash).mockRejectedValueOnce(
      new Error('hashing unavailable'),
    );
    const useCase = createUseCase({ repository, hasher });

    await expect(
      useCase.execute({
        name: 'Nova Pessoa',
        email: 'nova-pessoa@example.com',
        password: 'SenhaSegura123',
      }),
    ).rejects.toThrow('hashing unavailable');
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('validates the password before invoking the hasher', async () => {
    const repository = createRepository();
    const hasher = createHasher();
    const useCase = createUseCase({ repository, hasher });

    await expect(
      useCase.execute({
        name: 'Nova Pessoa',
        email: 'nova-pessoa@example.com',
        password: 'short',
      }),
    ).rejects.toMatchObject({
      code: 'invalid_password',
      status: 422,
    });
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('creates a participant and opaque session in the same unit of work', async () => {
    const users: User[] = [];
    const sessions: Session[] = [];
    const unitOfWork = createUnitOfWork(users, sessions);
    const useCase = createUseCase({
      repository: createRepository(users),
      sessionRepository: createSessionRepository(sessions),
      unitOfWork,
    });

    const output = await useCase.execute({
      name: 'Nova Pessoa',
      email: 'nova-pessoa@example.com',
      password: 'SenhaSegura123',
    });

    expect(unitOfWork.run).toHaveBeenCalledOnce();
    expect(output.sessionToken).toBe('opaque-session-token');
    expect(users).toHaveLength(1);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      userId: users[0]?.id,
      tokenHash: 'b'.repeat(64),
    });
  });

  test('rolls back the account when session persistence fails', async () => {
    const users: User[] = [];
    const sessions: Session[] = [];
    const sessionRepository = createSessionRepository(sessions);
    vi.mocked(sessionRepository.save).mockRejectedValueOnce(
      new Error('session write failed'),
    );
    const useCase = createUseCase({
      repository: createRepository(users),
      sessionRepository,
      unitOfWork: createUnitOfWork(users, sessions),
    });

    await expect(
      useCase.execute({
        name: 'Nova Pessoa',
        email: 'nova-pessoa@example.com',
        password: 'SenhaSegura123',
      }),
    ).rejects.toThrow('session write failed');
    expect(users).toHaveLength(0);
    expect(sessions).toHaveLength(0);
  });
});

function createUseCase(
  overrides: {
    repository?: UserRepository;
    sessionRepository?: SessionRepository;
    hasher?: PasswordHasherGateway;
    tokenGateway?: SessionTokenGateway;
    unitOfWork?: UnitOfWork;
  } = {},
): RegisterParticipantUseCase {
  return new RegisterParticipantUseCase(
    overrides.repository ?? createRepository(),
    overrides.sessionRepository ?? createSessionRepository(),
    overrides.hasher ?? createHasher(),
    overrides.tokenGateway ?? createTokenGateway(),
    overrides.unitOfWork ?? createUnitOfWork([], []),
    604_800,
  );
}

function createUnitOfWork(
  users: User[],
  sessions: Session[],
): UnitOfWork {
  return {
    run: vi.fn(async (work) => {
      const userSnapshot = [...users];
      const sessionSnapshot = [...sessions];
      try {
        return await work();
      } catch (error) {
        users.splice(0, users.length, ...userSnapshot);
        sessions.splice(0, sessions.length, ...sessionSnapshot);
        throw error;
      }
    }),
  };
}
