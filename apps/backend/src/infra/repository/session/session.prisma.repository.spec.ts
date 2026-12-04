import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../../generated/client/client.js';
import { config } from '../../../config/env.js';
import { Session } from '../../../domain/session/session.entity.js';
import { SessionPrismaRepository } from './session.prisma.repository.js';

const databaseName = `f02_sessions_${randomUUID().replaceAll('-', '')}`;
const databaseUrl = withDatabase(config.databaseUrl, databaseName);
const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const repository = new SessionPrismaRepository(prisma);
const createdSessionIds = new Set<string>();
const createdUserIds = new Set<string>();
let databaseCreated = false;

describe('SessionPrismaRepository', () => {
  beforeAll(async () => {
    if (config.nodeEnv !== 'test') {
      throw new Error('Repository integration tests require NODE_ENV=test');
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
        CONSTRAINT "pk_users" PRIMARY KEY ("id")
      );
    `);
    const migration = await readFile(
      new URL(
        '../../../../prisma/migrations/20261204131000_identity_sessions/migration.sql',
        import.meta.url,
      ),
      'utf8',
    );
    await prisma.$executeRawUnsafe(migration);
  });

  afterEach(async () => {
    if (createdSessionIds.size > 0) {
      await prisma.session.deleteMany({
        where: { id: { in: [...createdSessionIds] } },
      });
    }
    if (createdUserIds.size > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: [...createdUserIds] } },
      });
    }
    createdSessionIds.clear();
    createdUserIds.clear();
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

  test('round-trips active sessions by token hash without raw token data', async () => {
    const userId = await persistUser();
    const session = createSession(userId, 'a');
    createdSessionIds.add(session.id);

    await repository.save(session);

    const restored = await repository.findByTokenHash(session.tokenHash);
    const [stored] = await prisma.$queryRawUnsafe<{ token_hash: string }[]>(`
      SELECT "token_hash"::text
      FROM "sessions"
      WHERE "id" = '${session.id}'::uuid
    `);
    const columns = await prisma.$queryRawUnsafe<{ column_name: string }[]>(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'sessions'
    `);

    expect(restored).toMatchObject({
      id: session.id,
      userId,
      tokenHash: session.tokenHash,
    });
    expect(stored?.token_hash.trim()).toBe(session.tokenHash);
    expect(columns.map(({ column_name }) => column_name)).not.toContain(
      'token',
    );
  });

  test('persists revocation idempotently as the same session', async () => {
    const userId = await persistUser();
    const session = createSession(userId, 'b');
    createdSessionIds.add(session.id);
    await repository.save(session);

    const revokedAt = new Date('2026-12-04T12:00:01.000Z');
    await expect(repository.revoke(session.id, revokedAt)).resolves.toBe(true);
    await expect(repository.revoke(session.id, revokedAt)).resolves.toBe(false);

    await expect(repository.findById(session.id)).resolves.toMatchObject({
      revokedAt,
    });
  });

  test('rejects revocation before session creation without corrupting state', async () => {
    const userId = await persistUser();
    const session = createSession(userId, '9');
    createdSessionIds.add(session.id);
    await repository.save(session);

    await expect(
      repository.revoke(
        session.id,
        new Date('2026-12-04T11:59:59.999Z'),
      ),
    ).rejects.toMatchObject({
      code: 'invalid_session_expiration',
      status: 422,
    });

    await expect(repository.findById(session.id)).resolves.toMatchObject({
      revokedAt: null,
    });
  });

  test('database rejects revocation before creation', async () => {
    const userId = await persistUser();
    const session = createSession(userId, '8');
    createdSessionIds.add(session.id);
    await repository.save(session);

    await expect(
      prisma.$executeRaw`
        UPDATE "sessions"
        SET "revoked_at" = ${new Date('2026-12-04T11:59:59.999Z')}
        WHERE "id" = ${session.id}::uuid
      `,
    ).rejects.toThrow(/ck_sessions_revocation_after_creation/u);
  });

  test('removes sessions when their user is deleted', async () => {
    const userId = await persistUser();
    const session = createSession(userId, 'c');
    createdSessionIds.add(session.id);
    await repository.save(session);

    await prisma.user.delete({ where: { id: userId } });
    createdUserIds.delete(userId);

    await expect(repository.findById(session.id)).resolves.toBeNull();
  });

  test('applies the session lifecycle constraints and lookup indexes', async () => {
    const constraints = await prisma.$queryRawUnsafe<
      {
        conname: string;
        update_action: string | null;
      }[]
    >(`
      SELECT
        conname,
        CASE WHEN contype = 'f' THEN confupdtype::text ELSE NULL END
          AS update_action
      FROM pg_constraint
      WHERE conrelid = 'sessions'::regclass
    `);
    const indexes = await prisma.$queryRawUnsafe<
      { indexname: string; indexdef: string }[]
    >(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'sessions'
    `);

    expect(constraints.map(({ conname }) => conname)).toEqual(
      expect.arrayContaining([
        'pk_sessions',
        'uq_sessions_token_hash',
        'fk_sessions_user',
        'ck_sessions_expiry_after_creation',
        'ck_sessions_revocation_after_creation',
      ]),
    );
    expect(
      constraints.find(({ conname }) => conname === 'fk_sessions_user')
        ?.update_action,
    ).toBe('a');
    expect(indexes.map(({ indexname }) => indexname)).toEqual(
      expect.arrayContaining([
        'ix_sessions_user_created',
        'ix_sessions_active_expiry',
      ]),
    );
    expect(
      indexes.find(
        ({ indexname }) => indexname === 'ix_sessions_active_expiry',
      )?.indexdef,
    ).toMatch(
      /USING btree \(expires_at\) WHERE \(revoked_at IS NULL\)$/u,
    );
    expect(
      indexes.find(
        ({ indexname }) => indexname === 'ix_sessions_user_created',
      )?.indexdef,
    ).toMatch(/USING btree \(user_id, created_at DESC\)$/u);
  });
});

function createSession(userId: string, character: string): Session {
  return Session.create({
    userId,
    tokenHash: character.repeat(64),
    ttlSeconds: 60,
    createdAt: new Date('2026-12-04T12:00:00.000Z'),
  });
}

async function persistUser(): Promise<string> {
  const id = randomUUID();
  createdUserIds.add(id);
  await prisma.user.create({
    data: {
      id,
      email: `${id}@repository.test`,
      name: 'Session Owner',
      passwordHash: '$argon2id$fixture',
      role: 'participant',
      createdAt: new Date('2026-12-04T11:00:00.000Z'),
      updatedAt: new Date('2026-12-04T11:00:00.000Z'),
    },
  });
  return id;
}

function withDatabase(connectionString: string, database: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}
