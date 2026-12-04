import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../generated/client/client.js';
import { config } from '../../config/env.js';
import { User } from '../../domain/identity/user.entity.js';
import { Session } from '../../domain/session/session.entity.js';
import { UserPrismaRepository } from '../repository/identity/user.prisma.repository.js';
import { SessionPrismaRepository } from '../repository/session/session.prisma.repository.js';
import { PrismaUnitOfWork } from './prisma-unit-of-work.js';

const databaseName = `f02_atomic_${randomUUID().replaceAll('-', '')}`;
const databaseUrl = withDatabase(config.databaseUrl, databaseName);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const users = new UserPrismaRepository(prisma);
const sessions = new SessionPrismaRepository(prisma);
const unitOfWork = new PrismaUnitOfWork(prisma);
let databaseCreated = false;

describe('PrismaUnitOfWork', () => {
  beforeAll(async () => {
    if (config.nodeEnv !== 'test') {
      throw new Error('Persistence integration tests require NODE_ENV=test');
    }

    await adminPrisma.$connect();
    await adminPrisma.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
    databaseCreated = true;
    await prisma.$connect();
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "users" (
        "id" UUID NOT NULL,
        "email" VARCHAR(320) NOT NULL,
        "name" VARCHAR(120) NOT NULL,
        "password_hash" TEXT NOT NULL,
        "role" VARCHAR(20) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL,
        "updated_at" TIMESTAMPTZ NOT NULL,
        CONSTRAINT "pk_users" PRIMARY KEY ("id"),
        CONSTRAINT "uq_users_email" UNIQUE ("email")
      )
    `);
    const migration = await readFile(
      new URL(
        '../../../prisma/migrations/20261204131000_identity_sessions/migration.sql',
        import.meta.url,
      ),
      'utf8',
    );
    await prisma.$executeRawUnsafe(migration);
  });

  afterAll(async () => {
    try {
      await prisma.$disconnect();
    } finally {
      if (databaseCreated) {
        await adminPrisma.$executeRawUnsafe(
          `DROP DATABASE "${databaseName}" WITH (FORCE)`,
        );
      }
      await adminPrisma.$disconnect();
    }
  });

  test('commits account and session through the same transaction', async () => {
    const user = createUser('committed@atomic.test');
    const session = createSession(user.id, 'd');

    await unitOfWork.run(async () => {
      await users.save(user);
      await sessions.save(session);
    });

    await expect(users.findById(user.id)).resolves.toMatchObject({
      id: user.id,
    });
    await expect(sessions.findById(session.id)).resolves.toMatchObject({
      id: session.id,
      userId: user.id,
    });
  });

  test('rolls back the account and session together on failure', async () => {
    const user = createUser('rolled-back@atomic.test');
    const session = createSession(user.id, 'e');

    await expect(
      unitOfWork.run(async () => {
        await users.save(user);
        await sessions.save(session);
        throw new Error('force rollback');
      }),
    ).rejects.toThrow('force rollback');

    await expect(users.findById(user.id)).resolves.toBeNull();
    await expect(sessions.findById(session.id)).resolves.toBeNull();
  });
});

function createUser(email: string): User {
  return User.create({
    name: 'Atomic Participant',
    email,
    password: 'SenhaSegura123',
    passwordHash: '$argon2id$atomic',
  });
}

function createSession(userId: string, character: string): Session {
  return Session.create({
    userId,
    tokenHash: character.repeat(64),
    ttlSeconds: 60,
    createdAt: new Date('2026-12-04T12:00:00.000Z'),
  });
}

function withDatabase(connectionString: string, database: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}
