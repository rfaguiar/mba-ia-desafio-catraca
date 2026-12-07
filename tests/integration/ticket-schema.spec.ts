import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});

afterAll(async () => {
  await prisma.$disconnect();
});

test('migrates the ticket aggregate and payment job link', async () => {
  const ticketColumns = await prisma.$queryRaw<Array<{ column_name: string }>>`
    SELECT "column_name"
    FROM "information_schema"."columns"
    WHERE "table_schema" = 'public'
      AND "table_name" = 'tickets'
  `;
  expect(ticketColumns.map(({ column_name }) => column_name).sort()).toEqual([
    'buyer_email',
    'channel',
    'checked_in',
    'checked_in_at',
    'code',
    'created_at',
    'event_id',
    'id',
    'participant_id',
    'price_cents',
    'status',
    'updated_at',
  ]);

});

test('enforces ticket identity, state, price and unique codes', async () => {
  const constraints = await prisma.$queryRaw<Array<{
    constraint_name: string;
    definition: string;
  }>>`
    SELECT
      "conname" AS "constraint_name",
      pg_get_constraintdef("oid") AS "definition"
    FROM "pg_constraint"
    WHERE "conrelid" = 'tickets'::regclass
      AND "conname" IN (
        'ck_tickets_channel_identity',
        'ck_tickets_status',
        'ck_tickets_price',
        'ck_tickets_checked_in'
      )
  `;
  expect(constraints.map(({ constraint_name }) => constraint_name).sort())
    .toEqual([
      'ck_tickets_channel_identity',
      'ck_tickets_checked_in',
      'ck_tickets_price',
      'ck_tickets_status',
    ]);

  const codeConstraint = await prisma.$queryRaw<Array<{
    constraint_name: string;
  }>>`
    SELECT "conname" AS "constraint_name"
    FROM "pg_constraint"
    WHERE "conrelid" = 'tickets'::regclass
      AND "conname" = 'uq_tickets_code'
  `;
  expect(codeConstraint).toEqual([{ constraint_name: 'uq_tickets_code' }]);
});

test('links one recoverable payment job to a ticket', async () => {
  const jobColumns = await prisma.$queryRaw<Array<{ column_name: string }>>`
    SELECT "column_name"
    FROM "information_schema"."columns"
    WHERE "table_schema" = 'public'
      AND "table_name" = 'foundation_jobs'
      AND "column_name" IN (
        'ticket_id',
        'lease_expires_at',
        'gateway_completed_at'
      )
  `;
  expect(jobColumns.map(({ column_name }) => column_name).sort()).toEqual([
    'gateway_completed_at',
    'lease_expires_at',
    'ticket_id',
  ]);

  const paymentConstraints = await prisma.$queryRaw<Array<{
    constraint_name: string;
  }>>`
    SELECT "conname" AS "constraint_name"
    FROM "pg_constraint"
    WHERE "conrelid" = 'foundation_jobs'::regclass
      AND "conname" = 'ck_jobs_payment_ticket'
  `;
  expect(paymentConstraints).toEqual([
    { constraint_name: 'ck_jobs_payment_ticket' },
  ]);

  const foreignKey = await prisma.$queryRaw<Array<{ definition: string }>>`
    SELECT pg_get_constraintdef("oid") AS "definition"
    FROM "pg_constraint"
    WHERE "conrelid" = 'foundation_jobs'::regclass
      AND "conname" = 'fk_foundation_jobs_ticket'
  `;
  expect(foreignKey[0]?.definition).toContain(
    'FOREIGN KEY (ticket_id) REFERENCES tickets(id)',
  );

  const paymentIndexes = await prisma.$queryRaw<Array<{
    indexname: string;
    indexdef: string;
  }>>`
    SELECT "indexname", "indexdef"
    FROM "pg_indexes"
    WHERE "schemaname" = 'public'
      AND "tablename" = 'foundation_jobs'
      AND "indexname" IN ('uq_jobs_ticket_payment', 'ix_jobs_stale_claim')
  `;
  expect(paymentIndexes.map(({ indexname }) => indexname).sort()).toEqual([
    'ix_jobs_stale_claim',
    'uq_jobs_ticket_payment',
  ]);
  const uniquePaymentIndex = paymentIndexes.find(
    ({ indexname }) => indexname === 'uq_jobs_ticket_payment',
  );
  expect(uniquePaymentIndex?.indexdef).toContain(
    "WHERE ((kind)::text = 'process_payment'::text)",
  );
  const staleClaimIndex = paymentIndexes.find(
    ({ indexname }) => indexname === 'ix_jobs_stale_claim',
  );
  expect(staleClaimIndex?.indexdef).toContain(
    "WHERE ((status)::text = 'processing'::text)",
  );

  const paymentClaimIndex = await prisma.$queryRaw<Array<{
    indexdef: string;
  }>>`
    SELECT "indexdef"
    FROM "pg_indexes"
    WHERE "schemaname" = 'public'
      AND "tablename" = 'foundation_jobs'
      AND "indexname" = 'ix_jobs_payment_claim'
  `;
  expect(paymentClaimIndex).toHaveLength(1);
  expect(paymentClaimIndex[0]?.indexdef).toContain(
    '(kind, status, available_at, created_at)',
  );

  const foreignKeyIndex = await prisma.$queryRaw<Array<{ indexname: string }>>`
    SELECT "indexname"
    FROM "pg_indexes"
    WHERE "schemaname" = 'public'
      AND "tablename" = 'foundation_jobs'
      AND "indexname" = 'ix_jobs_ticket_id'
  `;
  expect(foreignKeyIndex).toEqual([{ indexname: 'ix_jobs_ticket_id' }]);
});

test('preserves generic jobs and requires one linked payment job', async () => {
  const ticketId = '00000000-0000-4000-8000-000000000701';
  const genericJobId = '00000000-0000-4000-8000-000000000702';
  const paymentJobId = '00000000-0000-4000-8000-000000000703';
  const duplicateJobId = '00000000-0000-4000-8000-000000000704';
  const unlinkedPaymentJobId = '00000000-0000-4000-8000-000000000705';
  const invalidPaymentJobId = '00000000-0000-4000-8000-000000000706';
  const linkedGenericJobId = '00000000-0000-4000-8000-000000000707';

  try {
    await prisma.$executeRaw`
      INSERT INTO "tickets" (
        "id", "event_id", "channel", "buyer_email", "price_cents",
        "code", "status"
      )
      VALUES (
        ${ticketId}::uuid,
        '00000000-0000-4000-8000-000000000101'::uuid,
        'partner',
        'ticket-schema@catraca.local',
        10000,
        'SCHEMA701',
        'pending'
      )
    `;
    await prisma.$executeRaw`
      INSERT INTO "foundation_jobs" ("id", "kind", "payload")
      VALUES (${genericJobId}::uuid, 'foundation_preparation', '{}'::jsonb)
    `;
    await expect(prisma.$executeRaw`
      INSERT INTO "foundation_jobs" ("id", "kind", "payload")
      VALUES (
        ${unlinkedPaymentJobId}::uuid,
        'process_payment',
        '{"cardSuffix":"0001"}'::jsonb
      )
    `).rejects.toThrow();

    await expect(prisma.$executeRaw`
      INSERT INTO "foundation_jobs" (
        "id", "kind", "payload", "ticket_id"
      )
      VALUES (
        ${invalidPaymentJobId}::uuid,
        'process_payment',
        '{"cardSuffix":"0001"}'::jsonb,
        '00000000-0000-4000-8000-000000000799'::uuid
      )
    `).rejects.toThrow();
    await prisma.$executeRaw`
      INSERT INTO "foundation_jobs" (
        "id", "kind", "payload", "ticket_id"
      )
      VALUES (
        ${linkedGenericJobId}::uuid,
        'foundation_preparation',
        '{}'::jsonb,
        ${ticketId}::uuid
      )
    `;

    await prisma.$executeRaw`
      INSERT INTO "foundation_jobs" (
        "id", "kind", "payload", "ticket_id"
      )
      VALUES (
        ${paymentJobId}::uuid,
        'process_payment',
        '{"cardSuffix":"0001"}'::jsonb,
        ${ticketId}::uuid
      )
    `;
    await expect(prisma.$executeRaw`
      INSERT INTO "foundation_jobs" (
        "id", "kind", "payload", "ticket_id"
      )
      VALUES (
        ${duplicateJobId}::uuid,
        'process_payment',
        '{"cardSuffix":"0002"}'::jsonb,
        ${ticketId}::uuid
      )
    `).rejects.toThrow();
  } finally {
    await prisma.foundationJob.deleteMany({
      where: {
        id: {
          in: [
            genericJobId,
            paymentJobId,
            duplicateJobId,
            unlinkedPaymentJobId,
            invalidPaymentJobId,
            linkedGenericJobId,
          ],
        },
      },
    });
    await prisma.ticket.deleteMany({ where: { id: ticketId } });
  }
});
