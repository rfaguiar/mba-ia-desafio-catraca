import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../../generated/client/client.js';
import { config } from '../../../config/env.js';
import { EventOwnershipAuthorizer } from '../../../domain/authorization/event-ownership.gateway.js';
import { Event } from '../../../domain/event/event.entity.js';
import { AuthorizeEventOwnerUseCase } from '../../../usecase/authorization/authorize-event-owner.usecase.js';
import { PublishEventUseCase } from '../../../usecase/event/publish-event.usecase.js';
import { AuthorizeEventMutationUseCase } from '../../../usecase/event/authorize-event-mutation.usecase.js';
import type { ResolveSessionPrincipal } from '../../../usecase/session/resolve-session.dto.js';
import { createEventFactory } from '../../../../tests/factories/event.factory.js';
import { PrismaUnitOfWork } from '../../persistence/prisma-unit-of-work.js';
import { PurchaseEventTermsPrismaQueries } from '../../queries/event/purchase-event-terms.prisma-queries.js';
import { EventPrismaQueries } from '../../queries/event/event.prisma-queries.js';
import { EventPrismaRepository } from './event.prisma.repository.js';

const databaseName = `f03_events_${randomUUID().replaceAll('-', '')}`;
const ownerId = '123e4567-e89b-42d3-a456-426614174000';
const otherOwnerId = '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd';
const databaseUrl = withDatabase(config.databaseUrl, databaseName);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const repository = new EventPrismaRepository(prisma);
const queries = new EventPrismaQueries(prisma);
const purchaseTermsQueries = new PurchaseEventTermsPrismaQueries(prisma);
let databaseCreated = false;

describe('EventPrismaRepository', () => {
  beforeAll(async () => {
    if (config.nodeEnv !== 'test') {
      throw new Error('Repository integration tests require NODE_ENV=test');
    }

    await adminPrisma.$connect();
    await adminPrisma.$executeRawUnsafe(
      `CREATE DATABASE "${databaseName}"`,
    );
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
        '../../../../prisma/migrations/20261206120000_events/migration.sql',
        import.meta.url,
      ),
      'utf8',
    );
    await prisma.$executeRawUnsafe(migration);
    await prisma.user.create({
      data: {
        id: ownerId,
        email: 'organizer-a@catraca.local',
        name: 'Organizador A',
        passwordHash: '$argon2id$persisted',
        role: 'organizer',
      },
    });
    await prisma.user.create({
      data: {
        id: otherOwnerId,
        email: 'organizer-b@catraca.local',
        name: 'Organizador B',
        passwordHash: '$argon2id$persisted',
        role: 'organizer',
      },
    });
  });

  afterEach(async () => {
    await prisma.event.deleteMany();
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

  test('round-trips a draft event through Prisma and PostgreSQL', async () => {
    const event = createEvent();

    await repository.save(event);

    await expect(repository.findById(event.id)).resolves.toMatchObject({
      id: event.id,
      ownerId,
      name: 'Evento persistido',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      location: 'Rua das Artes, 100',
      capacity: 80,
      occupiedSeats: 0,
      availableSeats: 80,
      priceCents: 10000,
      status: 'draft',
    });
  });

  test('deletes a persisted event', async () => {
    const event = createEvent();
    await repository.save(event);

    await repository.delete(event.id);

    await expect(repository.findById(event.id)).resolves.toBeNull();
  });

  test('persists publication through the public use case transaction', async () => {
    const event = createEvent();
    await repository.save(event);
    const useCase = new PublishEventUseCase(
      repository,
      new AuthorizeEventOwnerUseCase(new EventOwnershipAuthorizer()),
      () => new Date('2026-12-06T13:00:00.000Z'),
      new PrismaUnitOfWork(prisma),
      new AuthorizeEventMutationUseCase(),
    );

    const output = await useCase.execute({
      principal: organizerPrincipal,
      eventId: event.id,
    });

    expect(output).toMatchObject({
      id: event.id,
      status: 'published',
    });
    await expect(repository.findById(event.id)).resolves.toMatchObject({
      status: 'published',
      updatedAt: new Date('2026-12-06T13:00:00.000Z'),
    });
  });

  test('lists only events owned by the requested principal', async () => {
    const first = createEvent();
    const later = createEvent(
      'owned-later',
      new Date('2026-12-22T21:00:00.000Z'),
    );
    const foreign = Event.create({
      ownerId: otherOwnerId,
      name: 'Evento de B',
      startsAt: new Date('2026-12-21T21:00:00.000Z'),
      location: 'Local de B',
      capacity: 20,
      priceCents: 20000,
      now: new Date('2026-12-06T12:00:00.000Z'),
    });
    await repository.save(first);
    await repository.save(later);
    await repository.save(foreign);

    const owned = await queries.listOwned(ownerId);

    expect(owned.map(({ id }) => id)).toEqual([first.id, later.id]);
    expect(owned.every(({ ownerId: actualOwnerId }) => (
      actualOwnerId === ownerId
    ))).toBe(true);
  });

  test('gets an event only when both id and owner match', async () => {
    const owned = createEvent();
    const foreign = Event.create({
      ownerId: otherOwnerId,
      name: 'Evento de B',
      startsAt: new Date('2026-12-21T21:00:00.000Z'),
      location: 'Local de B',
      capacity: 20,
      priceCents: 20000,
      now: new Date('2026-12-06T12:00:00.000Z'),
    });
    await repository.save(owned);
    await repository.save(foreign);

    await expect(queries.getOwned(owned.id, ownerId)).resolves.toMatchObject({
      id: owned.id,
      ownerId,
    });
    await expect(
      queries.getOwned(foreign.id, ownerId),
    ).resolves.toBeNull();
    await expect(
      queries.getOwned('00000000-0000-4000-8000-000000000099', ownerId),
    ).resolves.toBeNull();
  });

  test('returns terms only for persisted published events', async () => {
    const draft = createEvent();
    const published = createEvent(
      'Evento publicado',
      new Date('2026-12-21T21:00:00.000Z'),
    );
    published.publish(new Date('2026-12-06T13:00:00.000Z'));
    await repository.save(draft);
    await repository.save(published);

    await expect(
      purchaseTermsQueries.getPublishedTerms(draft.id),
    ).resolves.toBeNull();
    await expect(
      purchaseTermsQueries.getPublishedTerms(published.id),
    ).resolves.toMatchObject({
      eventId: published.id,
      status: 'published',
      capacity: 80,
      occupiedSeats: 0,
      priceCents: 10000,
    });

  });

  test('projects only published events for the public catalog', async () => {
    const factory = createEventFactory(prisma);
    const published = await factory({
      ownerId,
      name: 'Evento publicado',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      location: 'Local público',
      capacity: 10,
      occupiedSeats: 3,
      priceCents: 10000,
      status: 'published',
    });
    await factory({
      ownerId,
      name: 'Evento rascunho',
      startsAt: new Date('2026-12-21T21:00:00.000Z'),
      location: 'Local privado',
      capacity: 10,
      occupiedSeats: 0,
      priceCents: 12000,
    });
    await factory({
      ownerId,
      name: 'Evento cancelado',
      startsAt: new Date('2026-12-22T21:00:00.000Z'),
      location: 'Local cancelado',
      capacity: 10,
      occupiedSeats: 0,
      priceCents: 13000,
      status: 'cancelled',
    });

    await expect(queries.listPublished()).resolves.toEqual([
      expect.objectContaining({
        id: published.id,
        name: 'Evento publicado',
        capacity: 10,
        occupiedSeats: 3,
        availableSeats: 7,
      }),
    ]);
  });

  test('conditionally rejects a stale capacity update below current occupancy', async () => {
    const stale = createEvent();
    await repository.save(stale);
    const current = await repository.findById(stale.id);
    expect(current).not.toBeNull();
    await prisma.event.update({
      where: { id: stale.id },
      data: { occupiedSeats: 3 },
    });
    stale.update({
      capacity: 2,
      now: new Date('2026-12-06T13:00:00.000Z'),
    });

    await expect(repository.update(stale)).rejects.toMatchObject({
      code: 'capacity_below_occupied',
      status: 409,
      details: { minCapacity: 3 },
    });
    await expect(repository.findById(stale.id)).resolves.toMatchObject({
      capacity: 80,
      occupiedSeats: 3,
    });
  });

  test('serializes partial updates without restoring omitted fields', async () => {
    const event = createEvent();
    await repository.save(event);
    const unitOfWork = new PrismaUnitOfWork(prisma);
    const firstLocked = deferred();
    const releaseFirst = deferred();
    let secondCompleted = false;

    const first = unitOfWork.run(async () => {
      const firstEvent = await repository.findByIdForUpdate(
        event.id,
        ownerId,
      );
      expect(firstEvent).not.toBeNull();
      firstEvent?.update({
        priceCents: 12000,
        now: new Date('2026-12-06T13:00:00.000Z'),
      });
      firstLocked.resolve();
      await releaseFirst.promise;
      if (firstEvent) await repository.update(firstEvent);
    });
    await firstLocked.promise;

    const second = unitOfWork.run(async () => {
      const secondEvent = await repository.findByIdForUpdate(
        event.id,
        ownerId,
      );
      expect(secondEvent).not.toBeNull();
      secondEvent?.update({
        name: 'Nome posterior',
        now: new Date('2026-12-06T13:01:00.000Z'),
      });
      if (secondEvent) await repository.update(secondEvent);
    }).finally(() => {
      secondCompleted = true;
    });
    await Promise.resolve();
    expect(secondCompleted).toBe(false);

    releaseFirst.resolve();
    await Promise.all([first, second]);

    await expect(repository.findById(event.id)).resolves.toMatchObject({
      name: 'Nome posterior',
      priceCents: 12000,
    });
  });

  test('enforces event values and ownership at the database boundary', async () => {
    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "events" (
          "id", "owner_id", "name", "starts_at", "location",
          "capacity", "occupied_seats", "price_cents", "status",
          "created_at", "updated_at"
        ) VALUES (
          gen_random_uuid(), '${ownerId}', 'Evento',
          '2026-12-20T21:00:00.000Z', 'Local', 2, 3, 100, 'draft',
          CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `),
    ).rejects.toThrow(/ck_events_occupied_range/u);

    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "events" (
          "id", "owner_id", "name", "starts_at", "location",
          "capacity", "occupied_seats", "price_cents", "status",
          "created_at", "updated_at"
        ) VALUES (
          gen_random_uuid(), '${ownerId}', 'Evento',
          '2026-12-20T21:00:00.000Z', 'Local', 10, 0, 100, 'archived',
          CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `),
    ).rejects.toThrow(/ck_events_status/u);
  });

  test('creates the specified event constraints and indexes', async () => {
    const constraints = await prisma.$queryRawUnsafe<{ conname: string }[]>(`
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'events'::regclass
    `);
    const indexes = await prisma.$queryRawUnsafe<{
      indexname: string;
      indexdef: string;
    }[]>(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'events'
    `);

    expect(constraints.map(({ conname }) => conname)).toEqual(
      expect.arrayContaining([
        'pk_events',
        'fk_events_owner',
        'ck_events_name_not_blank',
        'ck_events_location_not_blank',
        'ck_events_capacity_positive',
        'ck_events_occupied_range',
        'ck_events_price_positive',
        'ck_events_status',
      ]),
    );
    expect(indexes.map(({ indexname }) => indexname)).toEqual(
      expect.arrayContaining([
        'ix_events_owner_starts_at',
        'ix_events_published_starts_at',
        'ix_events_owner_id',
      ]),
    );
    expect(
      indexes.find(
        ({ indexname }) => indexname === 'ix_events_published_starts_at',
      )?.indexdef,
    ).toContain("WHERE ((status)::text = 'published'::text)");
  });
});

const organizerPrincipal: ResolveSessionPrincipal = {
  id: ownerId,
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

function createEvent(
  name = 'Evento persistido',
  startsAt = new Date('2026-12-20T21:00:00.000Z'),
): Event {
  return Event.create({
    ownerId,
    name,
    startsAt,
    location: 'Rua das Artes, 100',
    capacity: 80,
    priceCents: 10000,
    now: new Date('2026-12-06T12:00:00.000Z'),
  });
}

function withDatabase(connectionString: string, database: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}

function deferred(): {
  promise: Promise<void>;
  resolve: () => void;
} {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}
