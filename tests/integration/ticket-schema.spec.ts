import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required for ticket schema');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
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
});

test('enforces ticket identity, state, price and job uniqueness', async () => {
  const constraints = await prisma.$queryRaw<Array<{
    constraint_name: string;
    definition: string;
  }>>`
    SELECT
      "conname" AS "constraint_name",
      pg_get_constraintdef("oid") AS "definition"
    FROM "pg_constraint"
    WHERE "conrelid" IN ('tickets'::regclass, 'foundation_jobs'::regclass)
      AND "conname" IN (
        'ck_tickets_channel_identity',
        'ck_tickets_status',
        'ck_tickets_price',
        'ck_tickets_checked_in',
        'ck_jobs_payment_ticket'
      )
  `;
  expect(constraints.map(({ constraint_name }) => constraint_name).sort())
    .toEqual([
      'ck_jobs_payment_ticket',
      'ck_tickets_channel_identity',
      'ck_tickets_checked_in',
      'ck_tickets_price',
      'ck_tickets_status',
    ]);

  const paymentJobIndex = await prisma.$queryRaw<Array<{
    indexname: string;
    indexdef: string;
  }>>`
    SELECT "indexname", "indexdef"
    FROM "pg_indexes"
    WHERE "schemaname" = 'public'
      AND "tablename" = 'foundation_jobs'
      AND "indexname" = 'uq_jobs_ticket_payment'
  `;
  expect(paymentJobIndex).toHaveLength(1);
  expect(paymentJobIndex[0]?.indexdef).toContain(
    "WHERE ((kind)::text = 'process_payment'::text)",
  );
});
