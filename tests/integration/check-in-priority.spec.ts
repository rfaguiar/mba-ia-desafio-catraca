import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';
import { TicketInvalidForEventError } from '../../apps/backend/src/domain/check-in/errors.js';
import { CheckInPrismaGateway } from '../../apps/backend/src/infra/gateway/check-in.prisma-gateway.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const gateway = new CheckInPrismaGateway(prisma);
const operational = f07EventFixtures[0];
const otherTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-other-event',
);
let ownerId = '';
if (!otherTicket) throw new Error('F07 other-event ticket is missing');

describe('persisted check-in priority', () => {
  beforeAll(async () => {
    await prisma.event.findUniqueOrThrow({ where: { id: operational.id } });
    const row = await prisma.event.findUniqueOrThrow({
      where: { id: operational.id },
    });
    ownerId = row.ownerId;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  test.each([
    ['code from another event', otherTicket.code],
    ['missing code', 'DOESNOTEXI'],
  ])('rejects %s before event-dependent state', async (_label, code) => {
    await expect(
      gateway.checkIn({
        eventId: operational.id,
        ownerId,
        code,
      }),
    ).rejects.toBeInstanceOf(TicketInvalidForEventError);
  });
});
