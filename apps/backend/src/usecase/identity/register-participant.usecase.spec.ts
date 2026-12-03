import { describe, expect, test, vi } from 'vitest';
import { EmailAlreadyTakenError } from '../../domain/identity/errors.js';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';
import { User } from '../../domain/identity/user.entity.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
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
    const useCase = new RegisterParticipantUseCase(
      repository,
      createHasher(),
    );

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

  test('rejects a role supplied outside the typed input', async () => {
    const repository = createRepository();
    const useCase = new RegisterParticipantUseCase(repository, createHasher());

    await expect(
      useCase.execute({
        name: 'Nova Pessoa',
        email: 'nova-pessoa@example.com',
        password: 'SenhaSegura123',
        role: 'organizer',
      } as Parameters<typeof useCase.execute>[0]),
    ).rejects.toMatchObject({
      code: 'invalid_request',
      status: 422,
    });
    expect(repository.save).not.toHaveBeenCalled();
  });

  test('does not persist a partial account when hashing fails', async () => {
    const repository = createRepository();
    const hasher = createHasher();
    vi.mocked(hasher.hash).mockRejectedValueOnce(
      new Error('hashing unavailable'),
    );
    const useCase = new RegisterParticipantUseCase(repository, hasher);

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
    const useCase = new RegisterParticipantUseCase(repository, hasher);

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

  test('preserves unique-email semantics when persistence detects a race', async () => {
    const repository = createRepository();
    vi.mocked(repository.save).mockRejectedValueOnce(
      new EmailAlreadyTakenError(),
    );
    const useCase = new RegisterParticipantUseCase(
      repository,
      createHasher(),
    );

    await expect(
      useCase.execute({
        name: 'Nova Pessoa',
        email: 'nova-pessoa@example.com',
        password: 'SenhaSegura123',
      }),
    ).rejects.toMatchObject({
      code: 'email_taken',
      status: 409,
    });
  });
});
