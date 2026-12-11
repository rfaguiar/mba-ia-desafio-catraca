import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';

const databaseName = `f08_cancellation_${randomUUID().replaceAll('-', '')}`;
const databaseUrl = withDatabase(config.databaseUrl, databaseName);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const organizerId = '123e4567-e89b-42d3-a456-426614174000';
const historicalCancelledEventId = '2fd739bd-df4b-4c9e-8de0-df0e5f7bb4a1';
let databaseCreated = false;

describe('event cancellation migration', () => {
  beforeAll(async () => {
    if (config.nodeEnv !== 'test') {
      throw new Error('Migration integration tests require NODE_ENV=test');
    }

    await adminPrisma.$connect();
    await adminPrisma.$executeRawUnsafe(
      `CREATE DATABASE "${databaseName}"`,
    );
    databaseCreated = true;
    await prisma.$connect();

    for (const directory of [
      '20261203125200_foundation',
      '20261206120000_events',
      '20261207144500_tickets_and_payment_jobs',
      '20261207145500_payment_job_ticket_link',
    ]) {
      const migration = await readFile(
        new URL(
          `../../apps/backend/prisma/migrations/${directory}/migration.sql`,
          import.meta.url,
        ),
        'utf8',
      );
      await prisma.$executeRawUnsafe(migration);
    }

    await prisma.$executeRawUnsafe(`
      INSERT INTO "users" (
        "id", "email", "name", "password_hash", "role",
        "created_at", "updated_at"
      ) VALUES (
        '${organizerId}', 'organizer-a@catraca.local',
        'Organizador A', 'persisted-hash', 'organizer',
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `);
    await insertEvent(prisma, {
      id: historicalCancelledEventId,
      name: 'Cancelado antes de F08',
      occupiedSeats: 3,
      status: 'cancelled',
      updatedAt: '2026-12-09T18:00:00.000Z',
    });
    await prisma.$executeRawUnsafe(`
      INSERT INTO "tickets" (
        "id", "event_id", "channel", "buyer_email", "price_cents",
        "code", "status"
      ) VALUES
        (
          '${randomUUID()}', '${historicalCancelledEventId}',
          'partner', 'confirmed@catraca.local', 10000,
          'F08-BACKFILL-CONFIRMED', 'confirmed'
        ),
        (
          '${randomUUID()}', '${historicalCancelledEventId}',
          'partner', 'pending@catraca.local', 9000,
          'F08-BACKFILL-PENDING', 'pending'
        ),
        (
          '${randomUUID()}', '${historicalCancelledEventId}',
          'partner', 'declined@catraca.local', 8000,
          'F08-BACKFILL-DECLINED', 'declined'
        ),
        (
          '${randomUUID()}', '${historicalCancelledEventId}',
          'partner', 'cancelled@catraca.local', 7000,
          'F08-BACKFILL-CANCELLED', 'cancelled'
        ),
        (
          '${randomUUID()}', '${historicalCancelledEventId}',
          'partner', 'refunded@catraca.local', 6000,
          'F08-BACKFILL-REFUNDED', 'refunded'
        ),
        (
          '${randomUUID()}', '${historicalCancelledEventId}',
          'partner', 'failed-job@catraca.local', 5000,
          'F08-BACKFILL-FAILED-JOB', 'confirmed'
        ),
        (
          '${randomUUID()}', '${historicalCancelledEventId}',
          'partner', 'completed-job@catraca.local', 4000,
          'F08-BACKFILL-COMPLETED-JOB', 'confirmed'
        )
    `);
    await prisma.$executeRawUnsafe(`
      INSERT INTO "foundation_jobs" (
        "id", "kind", "payload", "status", "ticket_id",
        "locked_at", "completed_at", "last_error"
      )
      SELECT
        gen_random_uuid(), 'process_payment', '{"cardSuffix":"0003"}',
        CASE
          WHEN "code" = 'F08-BACKFILL-FAILED-JOB' THEN 'failed'
          WHEN "code" = 'F08-BACKFILL-COMPLETED-JOB' THEN 'completed'
          WHEN "status" = 'confirmed' THEN 'processing'
          ELSE 'pending'
        END,
        "id",
        CASE
          WHEN "status" = 'confirmed'
            AND "code" <> 'F08-BACKFILL-FAILED-JOB'
            AND "code" <> 'F08-BACKFILL-COMPLETED-JOB'
          THEN CURRENT_TIMESTAMP
          ELSE NULL
        END,
        CASE
          WHEN "code" = 'F08-BACKFILL-COMPLETED-JOB'
          THEN '2026-12-08T18:00:00.000Z'::timestamptz
          ELSE NULL
        END,
        CASE
          WHEN "code" = 'F08-BACKFILL-FAILED-JOB'
          THEN 'gateway terminal failure'
          WHEN "status" = 'confirmed'
            AND "code" <> 'F08-BACKFILL-COMPLETED-JOB'
          THEN 'lease previous owner'
          ELSE NULL
        END
      FROM "tickets"
      WHERE "event_id" = '${historicalCancelledEventId}'
        AND "status" IN ('confirmed', 'pending')
    `);
    const cancellationMigration = await readFile(
      new URL(
        '../../apps/backend/prisma/migrations/20261210173000_event_cancellation/migration.sql',
        import.meta.url,
      ),
      'utf8',
    );
    await prisma.$executeRawUnsafe(cancellationMigration);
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

  test('creates cancellation columns, constraints, and lookup index', async () => {
    const columns = await prisma.$queryRawUnsafe<{ column_name: string }[]>(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'events'
        AND column_name IN ('cancelled_at', 'cancelled_by_id')
    `);
    const constraints = await prisma.$queryRawUnsafe<{
      conname: string;
      definition: string;
    }[]>(`
      SELECT conname, pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
      WHERE conrelid = 'events'::regclass
    `);
    const index = await prisma.$queryRawUnsafe<{ indexdef: string }[]>(`
      SELECT indexdef
      FROM pg_indexes
      WHERE indexname = 'ix_events_status_cancelled_at'
    `);

    expect(columns.map(({ column_name }) => column_name).sort()).toEqual([
      'cancelled_at',
      'cancelled_by_id',
    ]);
    expect(constraints.map(({ conname }) => conname)).toEqual(
      expect.arrayContaining([
        'fk_events_cancelled_by',
        'ck_events_cancelled_shape',
        'ck_events_cancelled_occupancy',
      ]),
    );
    expect(index[0]?.indexdef).toContain(
      'CREATE INDEX ix_events_status_cancelled_at ON public.events USING btree (status, cancelled_at)',
    );
  });

  test('backfills pre-existing cancelled events from persisted event data', async () => {
    const [event] = await prisma.$queryRawUnsafe<
      {
        cancelled_at: Date;
        cancelled_by_id: string;
        occupied_seats: number;
      }[]
    >(`
      SELECT cancelled_at, cancelled_by_id, occupied_seats
      FROM events
      WHERE id = '${historicalCancelledEventId}'
    `);
    const [durableEvent] = await prisma.$queryRawUnsafe<
      {
        type: string;
        aggregate_version: number;
        event_id: string;
        actor_id: string;
        cancelled_at: Date;
        refunded_count: number;
        cancelled_count: number;
      }[]
    >(`
      SELECT
        type, aggregate_version, event_id, actor_id,
        cancelled_at, refunded_count, cancelled_count
      FROM event_cancellation_events
      WHERE event_id = '${historicalCancelledEventId}'
    `);
    const tickets = await prisma.$queryRawUnsafe<
      { code: string; status: string }[]
    >(`
      SELECT code, status
      FROM tickets
      WHERE event_id = '${historicalCancelledEventId}'
      ORDER BY code
    `);

    expect(event?.cancelled_at).toEqual(
      new Date('2026-12-09T18:00:00.000Z'),
    );
    expect(event?.cancelled_by_id).toBe(organizerId);
    expect(event?.occupied_seats).toBe(0);
    expect(durableEvent).toEqual({
      type: 'event.cancelled.v1',
      aggregate_version: 1,
      event_id: historicalCancelledEventId,
      actor_id: organizerId,
      cancelled_at: new Date('2026-12-09T18:00:00.000Z'),
      refunded_count: 3,
      cancelled_count: 1,
    });
    expect(tickets).toEqual([
      { code: 'F08-BACKFILL-CANCELLED', status: 'cancelled' },
      { code: 'F08-BACKFILL-COMPLETED-JOB', status: 'refunded' },
      { code: 'F08-BACKFILL-CONFIRMED', status: 'refunded' },
      { code: 'F08-BACKFILL-DECLINED', status: 'declined' },
      { code: 'F08-BACKFILL-FAILED-JOB', status: 'refunded' },
      { code: 'F08-BACKFILL-PENDING', status: 'cancelled' },
      { code: 'F08-BACKFILL-REFUNDED', status: 'refunded' },
    ]);
    const jobs = await prisma.$queryRawUnsafe<
      Array<{
        status: string;
        locked_at: Date | null;
        lease_expires_at: Date | null;
        completed_at: Date | null;
        last_error: string | null;
        code: string;
      }>
    >(`
      SELECT
        ticket.code,
        job.status, job.locked_at, job.lease_expires_at,
        job.completed_at, job.last_error
      FROM foundation_jobs AS job
      INNER JOIN tickets AS ticket ON ticket.id = job.ticket_id
      WHERE ticket.event_id = '${historicalCancelledEventId}'
      ORDER BY ticket.code
    `);
    expect(jobs).toEqual([
      {
        code: 'F08-BACKFILL-COMPLETED-JOB',
        status: 'completed',
        locked_at: null,
        lease_expires_at: null,
        completed_at: new Date('2026-12-08T18:00:00.000Z'),
        last_error: null,
      },
      {
        code: 'F08-BACKFILL-CONFIRMED',
        status: 'completed',
        locked_at: null,
        lease_expires_at: null,
        completed_at: new Date('2026-12-09T18:00:00.000Z'),
        last_error: null,
      },
      {
        code: 'F08-BACKFILL-FAILED-JOB',
        status: 'failed',
        locked_at: null,
        lease_expires_at: null,
        completed_at: null,
        last_error: 'gateway terminal failure',
      },
      {
        code: 'F08-BACKFILL-PENDING',
        status: 'completed',
        locked_at: null,
        lease_expires_at: null,
        completed_at: new Date('2026-12-09T18:00:00.000Z'),
        last_error: null,
      },
    ]);
  });

  test('keeps the event cancellation shape and zero occupancy indivisible', async () => {
    const eventId = randomUUID();

    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "events" (
          "id", "owner_id", "name", "starts_at", "location",
          "capacity", "occupied_seats", "price_cents", "status",
          "cancelled_at", "cancelled_by_id"
        ) VALUES (
          '${eventId}', '${organizerId}', 'Cancelado inválido',
          '2026-12-20T21:00:00.000Z', 'Local', 10, 0, 100, 'cancelled',
          NULL, NULL
        )
      `),
    ).rejects.toThrow(/ck_events_cancelled_shape/u);

    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "events" (
          "id", "owner_id", "name", "starts_at", "location",
          "capacity", "occupied_seats", "price_cents", "status",
          "cancelled_at", "cancelled_by_id"
        ) VALUES (
          '${eventId}', '${organizerId}', 'Cancelado com ocupação',
          '2026-12-20T21:00:00.000Z', 'Local', 10, 1, 100, 'cancelled',
          CURRENT_TIMESTAMP, '${organizerId}'
        )
      `),
    ).rejects.toThrow(/ck_events_cancelled_occupancy/u);
  });

  test('preserves checked-in history when a confirmed ticket is refunded', async () => {
    const eventId = randomUUID();
    const ticketId = randomUUID();
    await insertEvent(prisma, {
      id: eventId,
      name: 'Evento publicado',
      occupiedSeats: 1,
      status: 'published',
    });
    await prisma.$executeRawUnsafe(`
      INSERT INTO "tickets" (
        "id", "event_id", "channel", "buyer_email", "price_cents",
        "code", "status", "checked_in", "checked_in_at"
      ) VALUES (
        '${ticketId}', '${eventId}', 'partner',
        'buyer@catraca.local', 10000, '${ticketId.replaceAll('-', '').slice(0, 32)}',
        'confirmed', true, CURRENT_TIMESTAMP
      )
    `);

    await expect(
      prisma.$executeRawUnsafe(`
        UPDATE "tickets"
        SET "status" = 'refunded'
        WHERE "id" = '${ticketId}'
      `),
    ).resolves.toBe(1);

    const [ticket] = await prisma.$queryRawUnsafe<
      { status: string; checked_in: boolean; checked_in_at: Date | null }[]
    >(
      `SELECT status, checked_in, checked_in_at
       FROM tickets WHERE id = '${ticketId}'`,
    );
    expect(ticket).toMatchObject({ status: 'refunded', checked_in: true });
    expect(ticket?.checked_in_at).toBeInstanceOf(Date);
  });

  test('stores one valid durable event per cancellation', async () => {
    const eventId = randomUUID();
    const cancellationId = randomUUID();
    await insertEvent(prisma, {
      id: eventId,
      name: 'Evento cancelado',
      occupiedSeats: 0,
      status: 'cancelled',
      cancelledAt: 'CURRENT_TIMESTAMP',
      cancelledById: organizerId,
    });

    await prisma.$executeRawUnsafe(`
      INSERT INTO "event_cancellation_events" (
        "id", "event_id", "actor_id", "cancelled_at",
        "refunded_count", "cancelled_count"
      ) VALUES (
        '${cancellationId}', '${eventId}', '${organizerId}',
        CURRENT_TIMESTAMP, 2, 1
      )
    `);

    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "event_cancellation_events" (
          "id", "event_id", "actor_id", "cancelled_at"
        ) VALUES (
          '${randomUUID()}', '${eventId}', '${organizerId}',
          CURRENT_TIMESTAMP
        )
      `),
    ).rejects.toThrow(/uq_event_cancellation/u);
    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "event_cancellation_events" (
          "id", "event_id", "type", "actor_id", "cancelled_at"
        ) VALUES (
          '${randomUUID()}', '${randomUUID()}',
          'event.cancelled.v2', '${organizerId}', CURRENT_TIMESTAMP
        )
      `),
    ).rejects.toThrow(/fk_event_cancellation_event|ck_event_cancellation_type/u);
    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "event_cancellation_events" (
          "id", "event_id", "actor_id", "cancelled_at",
          "refunded_count"
        ) VALUES (
          '${randomUUID()}', '${randomUUID()}',
          '${organizerId}', CURRENT_TIMESTAMP, -1
        )
      `),
    ).rejects.toThrow(/fk_event_cancellation_event|ck_event_cancellation_counts/u);
    await expect(
      prisma.$executeRawUnsafe(`
        UPDATE "event_cancellation_events"
        SET "refunded_count" = 3
        WHERE "id" = '${cancellationId}'
      `),
    ).rejects.toThrow(/append-only/u);
    await expect(
      prisma.$executeRawUnsafe(`
        DELETE FROM "event_cancellation_events"
        WHERE "id" = '${cancellationId}'
      `),
    ).rejects.toThrow(/append-only/u);
  });
});

async function insertEvent(
  client: PrismaClient,
  input: {
    id: string;
    name: string;
    occupiedSeats: number;
    status: 'published' | 'cancelled';
    cancelledAt?: string;
    cancelledById?: string;
    updatedAt?: string;
  },
): Promise<void> {
  const cancellationColumns =
    input.cancelledAt === undefined
      ? ''
      : ', "cancelled_at", "cancelled_by_id"';
  const cancellationValues =
    input.cancelledAt === undefined
      ? ''
      : `, ${input.cancelledAt}, '${input.cancelledById}'`;
  const updatedAt =
    input.updatedAt === undefined
      ? 'CURRENT_TIMESTAMP'
      : `'${input.updatedAt}'`;

  await client.$executeRawUnsafe(`
    INSERT INTO "events" (
      "id", "owner_id", "name", "starts_at", "location",
      "capacity", "occupied_seats", "price_cents", "status",
      "created_at", "updated_at"${cancellationColumns}
    ) VALUES (
      '${input.id}', '${organizerId}', '${input.name}',
      '2026-12-20T21:00:00.000Z', 'Local', 10,
      ${input.occupiedSeats}, 100, '${input.status}',
      CURRENT_TIMESTAMP, ${updatedAt}${cancellationValues}
    )
  `);
}

function withDatabase(connectionString: string, database: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}
