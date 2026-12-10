import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';
import { TicketAlreadyUsedError } from '../../apps/backend/src/domain/check-in/errors.js';
import { CheckInPrismaGateway } from '../../apps/backend/src/infra/gateway/check-in.prisma-gateway.js';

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
const gateway = new CheckInPrismaGateway(prisma);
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
  const attempts = await Promise.allSettled(
    Array.from({ length: 2 }, () =>
      gateway.checkIn({
        eventId: operational.id,
        ownerId,
        code: unusedTicket.code,
      })),
  );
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
  expect(persisted.checkedIn).toBe(true);
  expect(persisted.checkedInAt).toEqual(
    fulfilled[0]?.status === 'fulfilled'
      ? fulfilled[0].value.ticket.checkedInAt
      : null,
  );
  expect(
    fulfilled[0]?.status === 'fulfilled'
      ? fulfilled[0].value.dashboard.checkIns
      : 0,
  ).toBe(2);
});
