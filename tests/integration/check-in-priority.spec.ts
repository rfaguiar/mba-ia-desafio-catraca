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
import {
  EventCancelledForCheckInError,
  TicketAlreadyUsedError,
  TicketInvalidForEventError,
  TicketNotConfirmedError,
} from '../../apps/backend/src/domain/check-in/errors.js';
import { CheckInPrismaGateway } from '../../apps/backend/src/infra/gateway/check-in.prisma-gateway.js';
import { EventOperationsPrismaQueries } from '../../apps/backend/src/infra/queries/check-in/event-operations.prisma-queries.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const gateway = new CheckInPrismaGateway(
  prisma,
  new EventOperationsPrismaQueries(prisma),
);
const operational = f07EventFixtures[0];
const unusedTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-unused-confirmed',
);
const pendingTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-pending',
);
const cancelledTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-cancelled-event',
);
const cancelledEvent = f07EventFixtures.find(
  ({ handle }) => handle === 'cancelled-event',
);
const otherTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-other-event',
);
let ownerId = '';
if (!unusedTicket) throw new Error('F07 unused ticket is missing');
if (!pendingTicket) throw new Error('F07 pending ticket is missing');
if (!cancelledTicket) {
  throw new Error('F07 cancelled-event ticket is missing');
}
if (!cancelledEvent) throw new Error('F07 cancelled event is missing');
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
    await prisma.event.update({
      where: { id: operational.id },
      data: {
        status: 'published',
        occupiedSeats: 3,
        cancelledAt: null,
        cancelledById: null,
      },
    });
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

  test('rejects a cancelled event after code ownership', async () => {
    await expect(
      gateway.checkIn({
        eventId: cancelledEvent.id,
        ownerId,
        code: cancelledTicket.code,
      }),
    ).rejects.toBeInstanceOf(EventCancelledForCheckInError);
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: cancelledTicket.id } }),
    ).resolves.toMatchObject({ checkedIn: false, checkedInAt: null });
  });

  test('keeps invalid code ahead of a cancelled event', async () => {
    await expect(
      gateway.checkIn({
        eventId: cancelledEvent.id,
        ownerId,
        code: 'MISSINGF07',
      }),
    ).rejects.toBeInstanceOf(TicketInvalidForEventError);
  });

  test('rejects a non-confirmed ticket without mutating it', async () => {
    await expect(
      gateway.checkIn({
        eventId: operational.id,
        ownerId,
        code: pendingTicket.code,
      }),
    ).rejects.toBeInstanceOf(TicketNotConfirmedError);
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: pendingTicket.id } }),
    ).resolves.toMatchObject({ checkedIn: false, checkedInAt: null });
  });

  test('waits for cancellation and refuses check-in after its commit', async () => {
    let announceLock!: () => void;
    let releaseLock!: () => void;
    const lockHeld = new Promise<void>((resolve) => {
      announceLock = resolve;
    });
    const keepLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    const cancellation = prisma.$transaction(async (transaction) => {
      await transaction.event.update({
        where: { id: operational.id },
        data: {
          status: 'cancelled',
          occupiedSeats: 0,
          cancelledAt: new Date(),
          cancelledById: ownerId,
        },
      });
      announceLock();
      await keepLock;
    });
    await lockHeld;

    const attempt = gateway.checkIn({
      eventId: operational.id,
      ownerId,
      code: unusedTicket.code,
    });
    try {
      await waitForBlockedEventRead();
    } finally {
      releaseLock();
    }
    await cancellation;

    await expect(attempt).rejects.toBeInstanceOf(
      EventCancelledForCheckInError,
    );
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: unusedTicket.id } }),
    ).resolves.toMatchObject({ checkedIn: false, checkedInAt: null });
  });
});

async function waitForBlockedEventRead(): Promise<void> {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const rows = await prisma.$queryRaw<Array<{ blocked: number }>>`
      SELECT COUNT(*)::integer AS blocked
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND query LIKE '%SELECT "status"%FROM "events"%'
    `;
    if ((rows[0]?.blocked ?? 0) > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Check-in did not wait for the event cancellation lock');
}
