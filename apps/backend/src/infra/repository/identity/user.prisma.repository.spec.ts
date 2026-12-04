import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../../generated/client/client.js';
import { config } from '../../../config/env.js';
import { EmailAlreadyTakenError } from '../../../domain/identity/errors.js';
import { User } from '../../../domain/identity/user.entity.js';
import { UserPrismaRepository } from './user.prisma.repository.js';

const schemaName = `f02_repository_${randomUUID().replaceAll('-', '')}`;
const databaseUrl = withSchema(config.databaseUrl, schemaName);
const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const repository = new UserPrismaRepository(prisma);
const createdUserIds = new Set<string>();
let schemaCreated = false;

describe('UserPrismaRepository', () => {
  beforeAll(async () => {
    if (config.nodeEnv !== 'test') {
      throw new Error('Repository integration tests require NODE_ENV=test');
    }

    await adminPrisma.$connect();
    await adminPrisma.$executeRawUnsafe(
      `CREATE SCHEMA "${schemaName}"`,
    );
    schemaCreated = true;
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
        CONSTRAINT "uq_users_email" UNIQUE ("email"),
        CONSTRAINT "ck_users_role"
          CHECK ("role" IN ('organizer', 'participant'))
      )
    `);
  });

  afterEach(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: [...createdUserIds] } },
    });
    createdUserIds.clear();
  });

  afterAll(async () => {
    try {
      await prisma.$disconnect();
    } finally {
      if (schemaCreated) {
        await adminPrisma.$executeRawUnsafe(
          `DROP SCHEMA "${schemaName}" CASCADE`,
        );
      }
      await adminPrisma.$disconnect();
    }
  });

  test('round-trips identity and finds normalized email', async () => {
    const user = User.create({
      name: 'Persisted User',
      email: 'persisted@repository.test',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$persisted',
    });
    createdUserIds.add(user.id);

    await repository.save(user);

    const byId = await repository.findById(user.id);
    const byEmail = await repository.findByEmail('PERSISTED@REPOSITORY.TEST');
    expect(byId).toMatchObject({ id: user.id, email: user.email });
    expect(byEmail).toMatchObject({ id: user.id, role: 'participant' });
  });

  test('translates the database email constraint to domain conflict', async () => {
    const first = User.create({
      name: 'First User',
      email: 'duplicate@repository.test',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$first',
    });
    createdUserIds.add(first.id);
    const duplicate = User.create({
      name: 'Duplicate User',
      email: 'duplicate@repository.test',
      password: 'SenhaSegura456',
      passwordHash: '$argon2id$duplicate',
    });
    await repository.save(first);

    await expect(repository.save(duplicate)).rejects.toBeInstanceOf(
      EmailAlreadyTakenError,
    );
  });

  test('deletes a persisted identity', async () => {
    const user = User.create({
      name: 'Deleted User',
      email: 'deleted@repository.test',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$deleted',
    });
    createdUserIds.add(user.id);
    await repository.save(user);

    await repository.delete(user.id);

    await expect(repository.findById(user.id)).resolves.toBeNull();
  });

  test('uses an isolated configured schema for this execution', async () => {
    const [row] = await prisma.$queryRawUnsafe<{ current_schema: string }[]>(
      'SELECT current_schema()',
    );

    expect(row?.current_schema).toBe(schemaName);
  });
});

function withSchema(connectionString: string, schema: string): string {
  const url = new URL(connectionString);
  url.searchParams.set('schema', schema);
  url.searchParams.set('options', `-c search_path=${schema}`);
  return url.toString();
}
