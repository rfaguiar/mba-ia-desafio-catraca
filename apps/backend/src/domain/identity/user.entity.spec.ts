import { describe, expect, test } from 'vitest';
import { AppError } from '../_shared/errors.js';
import {
  InvalidEmailError,
  InvalidNameError,
  InvalidPasswordError,
  InvalidRoleError,
} from './errors.js';
import { User } from './user.entity.js';

const validId = '123e4567-e89b-42d3-a456-426614174000';

describe('User', () => {
  test('creates a participant with a canonical public profile', () => {
    const user = User.create({
      name: '  Nova Pessoa  ',
      email: ' NOVA-PESSOA@EXAMPLE.COM ',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$valid',
    });

    expect({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }).toEqual({
      id: user.id,
      name: 'Nova Pessoa',
      email: 'nova-pessoa@example.com',
      role: 'participant',
    });
    expect(user.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(JSON.stringify({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })).not.toContain('argon2id');
  });

  test('rejects malformed registration values with public errors', () => {
    const cases = [
      {
        error: InvalidNameError,
        input: {
          name: 'A',
          email: 'ana@example.com',
          password: 'SenhaSegura123',
        },
      },
      {
        error: InvalidEmailError,
        input: {
          name: 'Ana Silva',
          email: 'invalid-email',
          password: 'SenhaSegura123',
        },
      },
      {
        error: InvalidPasswordError,
        input: {
          name: 'Ana Silva',
          email: 'ana@example.com',
          password: 'curta',
        },
      },
      {
        error: InvalidNameError,
        input: {
          name: '💥',
          email: 'ana@example.com',
          password: 'SenhaSegura123',
        },
      },
      {
        error: InvalidPasswordError,
        input: {
          name: 'Ana Silva',
          email: 'ana@example.com',
          password: '💥💥💥💥',
        },
      },
    ] as const;

    for (const { error, input } of cases) {
      expect(() =>
        User.create({
          ...input,
          passwordHash: '$argon2id$valid',
        }),
      ).toThrow(error);
    }
  });

  test('restores trusted identity from persistence without changing role', () => {
    const user = User.restore({
      id: validId,
      name: 'Organizador A',
      email: 'organizer-a@catraca.local',
      passwordHash: '$argon2id$seeded',
      role: 'organizer',
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-02T00:00:00Z'),
    });

    expect({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }).toEqual({
      id: validId,
      name: 'Organizador A',
      email: 'organizer-a@catraca.local',
      role: 'organizer',
    });
  });

  test('rejects untrusted persisted role', () => {
    expect(() =>
      User.restore({
        id: validId,
        name: 'Pessoa',
        email: 'pessoa@example.com',
        passwordHash: '$argon2id$valid',
        role: 'admin',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ).toThrow(InvalidRoleError);
  });

  test('domain failures expose stable HTTP semantics', () => {
    try {
      User.create({
        name: 'Ana Silva',
        email: 'invalid-email',
        password: 'SenhaSegura123',
        passwordHash: '$argon2id$valid',
      });
      throw new Error('Expected invalid email');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({
        code: 'invalid_email',
        status: 422,
      });
    }
  });

  test('cannot be serialized as an entity', () => {
    const user = User.create({
      name: 'Ana Silva',
      email: 'ana@example.com',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$valid',
    });

    expect(() => JSON.stringify(user)).toThrow(
      'Do not serialize User directly. Use an application DTO.',
    );
  });

  test.each([
    { name: '💥💥', password: '💥'.repeat(8), valid: true },
    { name: '💥'.repeat(120), password: '💥'.repeat(128), valid: true },
    { name: '💥'.repeat(121), password: '💥'.repeat(8), valid: false },
    { name: '💥💥', password: '💥'.repeat(129), valid: false },
  ])(
    'enforces Unicode boundaries for $name and password',
    ({ name, password, valid }) => {
      const create = (): User =>
        User.create({
          name,
          email: 'unicode@example.com',
          password,
          passwordHash: '$argon2id$valid',
        });

      if (valid) {
        expect(create()).toBeInstanceOf(User);
        return;
      }

      expect(create).toThrow(AppError);
    },
  );
});
