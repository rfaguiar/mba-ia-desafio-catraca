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

  const paymentIndexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
    SELECT "indexname"
    FROM "pg_indexes"
    WHERE "schemaname" = 'public'
      AND "tablename" = 'foundation_jobs'
      AND "indexname" IN ('uq_jobs_ticket_payment', 'ix_jobs_stale_claim')
  `;
  expect(paymentIndexes.map(({ indexname }) => indexname).sort()).toEqual([
    'ix_jobs_stale_claim',
    'uq_jobs_ticket_payment',
  ]);
});
