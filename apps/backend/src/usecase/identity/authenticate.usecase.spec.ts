import { describe, expect, test, vi } from 'vitest';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';
import { User } from '../../domain/identity/user.entity.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
import { Session } from '../../domain/session/session.entity.js';
import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import { AuthenticateUseCase } from './authenticate.usecase.js';

const organizer = User.restore({
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  passwordHash: '$argon2id$persisted',
  role: 'organizer',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
});

describe('AuthenticateUseCase', () => {
  test('authenticates persisted identity and creates a new opaque session', async () => {
    const sessions: Session[] = [];
    const sessionRepository = createSessionRepository(sessions);
    const useCase = createUseCase({ sessionRepository });

    const output = await useCase.execute({
      email: ' ORGANIZER-A@CATRACA.LOCAL ',
      password: 'Catraca123!',
    });

    expect(output).toEqual({
      user: {
        id: organizer.id,
        name: organizer.name,
        email: organizer.email,
        role: 'organizer',
      },
      sessionToken: 'new-opaque-token',
    });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      userId: organizer.id,
      tokenHash: 'f'.repeat(64),
    });
  });

  test('returns the same error for wrong password and unknown email', async () => {
    const wrongPasswordHasher = createPasswordHasher();
    vi.mocked(wrongPasswordHasher.verify).mockResolvedValue(false);
    const wrongPassword = createUseCase({ passwordHasher: wrongPasswordHasher });
    const unknownHasher = createPasswordHasher();
    const unknown = createUseCase({
      userRepository: createUserRepository(null),
      passwordHasher: unknownHasher,
    });

    const [wrongResult, unknownResult] = await Promise.allSettled([
      wrongPassword.execute({
        email: organizer.email,
        password: 'SenhaErrada123',
      }),
      unknown.execute({
        email: 'missing@catraca.local',
        password: 'SenhaErrada123',
      }),
    ]);

    expect(rejectionShape(wrongResult)).toEqual(rejectionShape(unknownResult));
    expect(unknownHasher.verifyDummy).toHaveBeenCalledWith('SenhaErrada123');
  });

  test('rotates a previous session atomically with login', async () => {
    const previous = Session.create({
      userId: organizer.id,
      tokenHash: 'e'.repeat(64),
      ttlSeconds: 2_524_608_000,
      createdAt: new Date('2020-01-01T00:00:00.000Z'),
    });
    const sessions = [previous];
    const sessionRepository = createSessionRepository(sessions);
    const unitOfWork = createUnitOfWork();
    const tokenGateway = createTokenGateway();
    const useCase = createUseCase({
      sessionRepository,
      tokenGateway,
      unitOfWork,
    });

    await useCase.execute({
      email: organizer.email,
      password: 'Catraca123!',
      currentToken: 'previous-opaque-token',
    });

    expect(unitOfWork.run).toHaveBeenCalledOnce();
    expect(sessionRepository.revoke).toHaveBeenCalledWith(
      previous.id,
      expect.any(Date),
    );
    expect(sessions.filter((session) => session.revokedAt === null)).toHaveLength(
      1,
    );
  });

  test('does not issue a session when credentials are invalid', async () => {
    const passwordHasher = createPasswordHasher();
    vi.mocked(passwordHasher.verify).mockResolvedValue(false);
    const sessionRepository = createSessionRepository();
    const useCase = createUseCase({ passwordHasher, sessionRepository });

    await expect(
      useCase.execute({
        email: organizer.email,
        password: 'SenhaErrada123',
      }),
    ).rejects.toMatchObject({
      code: 'invalid_credentials',
      status: 401,
    });
    expect(sessionRepository.save).not.toHaveBeenCalled();
  });
});

function createUseCase(
  overrides: {
    userRepository?: UserRepository;
    sessionRepository?: SessionRepository;
    passwordHasher?: PasswordHasherGateway;
    tokenGateway?: SessionTokenGateway;
    unitOfWork?: UnitOfWork;
  } = {},
): AuthenticateUseCase {
  return new AuthenticateUseCase(
    overrides.userRepository ?? createUserRepository(organizer),
    overrides.sessionRepository ?? createSessionRepository(),
    overrides.passwordHasher ?? createPasswordHasher(),
    overrides.tokenGateway ?? createTokenGateway(),
    overrides.unitOfWork ?? createUnitOfWork(),
    604_800,
  );
}

function createPasswordHasher(): PasswordHasherGateway {
  return {
    hash: vi.fn(async () => '$argon2id$new'),
    verify: vi.fn(async () => true),
    verifyDummy: vi.fn(async () => false),
  };
}

function createTokenGateway(): SessionTokenGateway {
  return {
    generate: vi.fn(() => 'new-opaque-token'),
    hash: vi.fn((token) =>
      token === 'previous-opaque-token' ? 'e'.repeat(64) : 'f'.repeat(64),
    ),
  };
}

function createUserRepository(found: User | null): UserRepository {
  return {
    findById: vi.fn(async () => found),
    findByEmail: vi.fn(async () => found),
    save: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
  };
}

function createSessionRepository(sessions: Session[] = []): SessionRepository {
  return {
    findById: vi.fn(async (id) =>
      sessions.find((session) => session.id === id) ?? null,
    ),
    findByTokenHash: vi.fn(async (hash) =>
      sessions.find((session) => session.tokenHash === hash) ?? null,
    ),
    save: vi.fn(async (session) => {
      sessions.push(session);
    }),
    revoke: vi.fn(async (id) => {
      const session = sessions.find((candidate) => candidate.id === id);
      if (!session || session.revokedAt) return false;
      session.revoke();
      return true;
    }),
    delete: vi.fn(async () => undefined),
  };
}

function createUnitOfWork(): UnitOfWork {
  return { run: vi.fn(async (work) => work()) };
}

function rejectionShape(result: PromiseSettledResult<unknown>): unknown {
  if (result.status === 'fulfilled') return result.value;
  if (!(result.reason instanceof Error)) return result.reason;
  return {
    code: 'code' in result.reason ? result.reason.code : undefined,
    status: 'status' in result.reason ? result.reason.status : undefined,
  };
}
