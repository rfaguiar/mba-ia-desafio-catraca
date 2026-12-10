import { PrismaPg } from '@prisma/adapter-pg';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';
import { TicketInvalidForEventError } from '../../apps/backend/src/domain/check-in/errors.js';
import { TicketAlreadyUsedError } from '../../apps/backend/src/domain/check-in/errors.js';
import { CheckInPrismaGateway } from '../../apps/backend/src/infra/gateway/check-in.prisma-gateway.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const gateway = new CheckInPrismaGateway(prisma);
const operational = f07EventFixtures[0];
const unusedTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-unused-confirmed',
);
const otherTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-other-event',
);
let ownerId = '';
if (!unusedTicket) throw new Error('F07 unused ticket is missing');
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
    await prisma.ticket.update({
      where: { id: unusedTicket.id },
      data: { checkedIn: false, checkedInAt: null },
    });
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.ticket.update({
      where: { id: unusedTicket.id },
      data: { checkedIn: false, checkedInAt: null },
    });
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

  test('conditionally records one confirmed ticket and returns its snapshot', async () => {
    const before = await prisma.ticket.findMany({
      where: { eventId: operational.id, id: { not: unusedTicket.id } },
      orderBy: { id: 'asc' },
    });
    const result = await gateway.checkIn({
      eventId: operational.id,
      ownerId,
      code: unusedTicket.code,
    });

    expect(result.ticket).toMatchObject({
      ticketId: unusedTicket.id,
      checkedIn: true,
      checkedInAt: expect.any(Date),
    });
    expect(result.dashboard).toMatchObject({
      confirmed: 2,
      pending: 1,
      checkIns: 2,
      availableSeats: 7,
      revenueCents: 22_000,
      refunded: 1,
    });
    const firstTimestamp = result.ticket.checkedInAt;
    await expect(
      gateway.checkIn({
        eventId: operational.id,
        ownerId,
        code: unusedTicket.code,
      }),
    ).rejects.toBeInstanceOf(TicketAlreadyUsedError);
    await expect(
      prisma.ticket.findMany({
        where: { eventId: operational.id, id: { not: unusedTicket.id } },
        orderBy: { id: 'asc' },
      }),
    ).resolves.toEqual(before);
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: unusedTicket.id } }),
    ).resolves.toMatchObject({
      checkedIn: true,
      checkedInAt: firstTimestamp,
    });
  });
});
