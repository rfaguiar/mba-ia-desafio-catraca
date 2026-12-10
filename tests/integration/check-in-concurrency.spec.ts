import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';
import { TicketAlreadyUsedError } from '../../apps/backend/src/domain/check-in/errors.js';
import { CheckInPrismaGateway } from '../../apps/backend/src/infra/gateway/check-in.prisma-gateway.js';
import { EventOperationsPrismaQueries } from '../../apps/backend/src/infra/queries/check-in/event-operations.prisma-queries.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const operational = f07EventFixtures[0];
const unusedTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-unused-confirmed',
);
if (!unusedTicket) throw new Error('F07 unused ticket is missing');
const gateway = new CheckInPrismaGateway(
  prisma,
  new EventOperationsPrismaQueries(prisma),
);
let ownerId = '';

beforeAll(async () => {
  const event = await prisma.event.findUniqueOrThrow({
    where: { id: operational.id },
  });
  ownerId = event.ownerId;
  await prisma.ticket.update({
    where: { id: unusedTicket.id },
    data: { checkedIn: false, checkedInAt: null },
  });
});

afterAll(async () => {
  await prisma.ticket.update({
    where: { id: unusedTicket.id },
    data: { checkedIn: false, checkedInAt: null },
  });
  await prisma.$disconnect();
});

test('allows exactly one of simultaneous uses of the same ticket', async () => {
  let releaseLock!: () => void;
  let announceLock!: () => void;
  const lockHeld = new Promise<void>((resolve) => {
    announceLock = resolve;
  });
  const keepLock = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  const lock = prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`
      SELECT "id"
      FROM "tickets"
      WHERE "id"::text = ${unusedTicket.id}
      FOR UPDATE
    `;
    announceLock();
    await keepLock;
  });
  await lockHeld;

  const attemptsPromise = Promise.allSettled(
    Array.from({ length: 2 }, () =>
      gateway.checkIn({
        eventId: operational.id,
        ownerId,
        code: unusedTicket.code,
      })),
  );
  try {
    await waitForBlockedCheckIns();
  } finally {
    releaseLock();
  }
  const attempts = await attemptsPromise;
  await lock;
  const fulfilled = attempts.filter(
    (result) => result.status === 'fulfilled',
  );
  const rejected = attempts.filter(
    (result) => result.status === 'rejected',
  );

  expect(fulfilled).toHaveLength(1);
  expect(rejected).toHaveLength(1);
  expect(rejected[0]?.reason).toBeInstanceOf(TicketAlreadyUsedError);
  const persisted = await prisma.ticket.findUniqueOrThrow({
    where: { id: unusedTicket.id },
  });
  const winner =
    fulfilled[0]?.status === 'fulfilled' ? fulfilled[0].value : null;
  expect(persisted.checkedIn).toBe(true);
  expect(winner?.ticket.checkedInAt).toBeInstanceOf(Date);
  expect(persisted.checkedInAt).toBeInstanceOf(Date);
  expect(persisted.checkedInAt).toEqual(winner?.ticket.checkedInAt);
  expect(winner?.dashboard.checkIns).toBe(2);
});

async function waitForBlockedCheckIns(): Promise<void> {
  const deadline = Date.now() + 2_000;
  while (Date.now() < deadline) {
    const rows = await prisma.$queryRaw<Array<{ blocked: number }>>`
      SELECT COUNT(*)::integer AS blocked
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND (
          query LIKE '%UPDATE "tickets"%'
          OR query LIKE '%SELECT "status"%FROM "events"%'
        )
    `;
    if ((rows[0]?.blocked ?? 0) >= 2) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Concurrent check-ins did not reach the row-lock barrier');
}
