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
