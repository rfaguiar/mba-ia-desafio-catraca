import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'argon2';
import { PrismaClient, type Prisma } from '../generated/client/client.js';
import { eventFixtures } from './event-fixtures.js';
import {
  f04EventFixtures,
  f04TicketFixtures,
  paymentJobIdFor,
} from './f04-fixtures.js';
import {
  f05AccountFixtures,
  f05PendingPaymentJobId,
  f05PublishedAvailableEventId,
  f05TicketFixtures,
} from './f05-fixtures.js';
import {
  f06EventFixtures,
  f06PendingPaymentJobId,
  f06TicketFixtures,
} from './f06-fixtures.js';
import {
  f08CancellationAt,
  f08CancellationEventId,
  f08EventFixtures,
  f08TicketFixtures,
} from './f08-fixtures.js';
import { materializeF07Fixtures } from './f07-fixtures.js';

const DEFAULT_SEED_PASSWORD = 'Catraca123!';

const foundationAccounts = [
  {
    email: 'organizer-a@catraca.local',
    name: 'Organizador A',
    role: 'organizer',
  },
  {
    email: 'organizer-b@catraca.local',
    name: 'Organizador B',
    role: 'organizer',
  },
  {
    email: 'participant@catraca.local',
    name: 'Participante',
    role: 'participant',
  },
] as const;

const accounts = [
  ...foundationAccounts,
  ...f05AccountFixtures,
] as const;

const preparationJobId = '00000000-0000-4000-8000-000000000001';
const activateF04PaymentJobs = process.argv.includes(
  '--activate-f04-payment-jobs',
);
const resetF04Fixtures =
  activateF04PaymentJobs || process.argv.includes('--reset-f04-fixtures');
const resetF05Fixtures =
  process.env['RESET_F05_FIXTURES'] === 'true' ||
  process.argv.includes('--reset-f05-fixtures');
const resetF06Fixtures = process.argv.includes('--reset-f06-fixtures');
const activateF08CancellationFixtures = process.argv.includes(
  '--activate-f08-cancellation-fixtures',
);
const resetF07Fixtures = process.argv.includes('--reset-f07-fixtures');
type EventFixture = {
  id: string;
  name: string;
  ownerEmail: string;
  startsInDays: number;
  location: string;
  capacity: number;
  occupiedSeats: number;
  priceCents: number;
  status: string;
};

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to seed the foundation');
}

const adapter = new PrismaPg(
  databaseUrl,
  { schema: databaseSchema(databaseUrl) },
);
const prisma = new PrismaClient({ adapter });

async function seed(): Promise<void> {
  const seedStartedAt = new Date();
  if (activateF08CancellationFixtures) {
    await seedF08Fixtures();
    return;
  }
  if (resetF06Fixtures) {
    await seedF06Fixtures(seedStartedAt);
    return;
  }
  if (resetF07Fixtures) {
    await seedF07Fixtures(seedStartedAt);
    return;
  }
  const passwordHash = await hashSeedPassword();

  await prisma.$transaction(async (transaction) => {
    for (const account of accounts) {
      const email = account.email.trim().toLowerCase();
      await transaction.user.upsert({
        where: { email },
        create: {
          email,
          name: account.name,
          passwordHash,
          role: account.role,
        },
        update: {
          name: account.name,
          passwordHash,
          role: account.role,
        },
      });
    }

    await transaction.foundationJob.upsert({
      where: { id: preparationJobId },
      create: {
        id: preparationJobId,
        kind: 'payment_preparation',
        payload: {
          handle: 'foundation-job-preparation',
          cardSuffix: '0001',
        },
        status: 'pending',
      },
      update: {},
    });

    for (const fixture of eventFixtures) {
      await upsertEventFixture(
        transaction,
        fixture,
        seedStartedAt,
        false,
      );
    }

    const f04EventIds = f04EventFixtures.map(({ id }) => id);
    const f04TicketIds = f04TicketFixtures.map(({ id }) => id);
    if (resetF04Fixtures) {
      await deleteCancellationSnapshots(transaction, f04EventIds);
      const staleTickets = await transaction.ticket.findMany({
        where: {
          eventId: { in: f04EventIds },
          id: { notIn: f04TicketIds },
        },
        select: { id: true },
      });
      const staleTicketIds = staleTickets.map(({ id }) => id);
      await transaction.foundationJob.deleteMany({
        where: { ticketId: { in: staleTicketIds } },
      });
      await transaction.ticket.deleteMany({
        where: { id: { in: staleTicketIds } },
      });
    }

    for (const fixture of f04EventFixtures) {
      await upsertEventFixture(
        transaction,
        {
          ...fixture,
          name: fixture.handle,
        },
        seedStartedAt,
        resetF04Fixtures,
      );
    }

    for (const fixture of f04TicketFixtures) {
      const buyerEmail = `f04-${fixture.id.slice(-3)}@example.com`;
      const isPending = fixture.status === 'pending';
      const completedAt = isPending ? null : seedStartedAt;
      await transaction.ticket.upsert({
        where: { id: fixture.id },
        create: {
          id: fixture.id,
          eventId: fixture.eventId,
          channel: 'partner',
          buyerEmail,
          priceCents: fixture.priceCents,
          code: fixture.code,
          status: fixture.status,
          checkedIn: false,
          checkedInAt: null,
          createdAt: seedStartedAt,
        },
        update: {
          ...(resetF04Fixtures
            ? {
                eventId: fixture.eventId,
                participantId: null,
                channel: 'partner',
                buyerEmail,
                priceCents: fixture.priceCents,
                code: fixture.code,
                status: fixture.status,
                checkedIn: false,
                checkedInAt: null,
                createdAt: seedStartedAt,
              }
            : {}),
        },
      });
      await transaction.foundationJob.upsert({
        where: { id: paymentJobIdFor(fixture.id) },
        create: {
          id: paymentJobIdFor(fixture.id),
          kind: 'process_payment',
          payload: { cardSuffix: fixture.cardSuffix },
          ticketId: fixture.id,
          status: isPending ? 'pending' : 'completed',
          attempts: 0,
          availableAt: isPending
            ? f04PaymentAvailableAt(seedStartedAt, activateF04PaymentJobs)
            : seedStartedAt,
          gatewayCompletedAt: completedAt,
          completedAt,
          createdAt: seedStartedAt,
        },
        update: {
          ...(resetF04Fixtures
            ? {
                kind: 'process_payment',
                payload: { cardSuffix: fixture.cardSuffix },
                ticketId: fixture.id,
                status: isPending ? 'pending' : 'completed',
                attempts: 0,
                availableAt: isPending
                  ? f04PaymentAvailableAt(seedStartedAt, activateF04PaymentJobs)
                  : seedStartedAt,
                lockedAt: null,
                leaseExpiresAt: null,
                gatewayCompletedAt: completedAt,
                completedAt,
                lastError: null,
                createdAt: seedStartedAt,
              }
            : isPending
              ? {
                  availableAt: f04PaymentAvailableAt(
                    seedStartedAt,
                    activateF04PaymentJobs,
                  ),
                }
              : {}),
        },
      });
    }

    for (const fixture of f05TicketFixtures) {
      const participant = await transaction.user.findUniqueOrThrow({
        where: { email: fixture.participantEmail },
      });
      const values = {
        eventId: f05PublishedAvailableEventId,
        participantId: participant.id,
        channel: 'web',
        buyerEmail: null,
        priceCents: 10_000,
        code: fixture.code,
        status: fixture.status,
        checkedIn: false,
        checkedInAt: null,
        createdAt: seedStartedAt,
      };
      await transaction.ticket.upsert({
        where: { id: fixture.id },
        create: { id: fixture.id, ...values },
        update: resetF05Fixtures ? values : {},
      });
    }

    await materializeCancellationSnapshots(
      transaction,
      [...eventFixtures, ...f04EventFixtures],
    );

    const pendingFixture = f05TicketFixtures[0];
    await transaction.foundationJob.upsert({
      where: { id: f05PendingPaymentJobId },
      create: {
        id: f05PendingPaymentJobId,
        kind: 'process_payment',
        payload: { cardSuffix: pendingFixture.cardSuffix },
        ticketId: pendingFixture.id,
        status: 'pending',
        attempts: 0,
        availableAt: seedStartedAt,
        createdAt: seedStartedAt,
      },
      update: resetF05Fixtures
        ? {
            kind: 'process_payment',
            payload: { cardSuffix: pendingFixture.cardSuffix },
            ticketId: pendingFixture.id,
            status: 'pending',
            attempts: 0,
            availableAt: seedStartedAt,
            lockedAt: null,
            leaseExpiresAt: null,
            gatewayCompletedAt: null,
            completedAt: null,
            lastError: null,
            createdAt: seedStartedAt,
          }
        : {},
    });

    await materializeF07Fixtures(
      transaction,
      seedStartedAt,
      resetF07Fixtures,
    );
  }, {
    timeout: 30_000,
  });
}

async function seedF07Fixtures(seedStartedAt: Date): Promise<void> {
  const passwordHash = await hashSeedPassword();
  await prisma.$transaction(async (transaction) => {
    for (const account of foundationAccounts) {
      const email = account.email.trim().toLowerCase();
      await transaction.user.upsert({
        where: { email },
        create: {
          email,
          name: account.name,
          passwordHash,
          role: account.role,
        },
        update: {
          name: account.name,
          passwordHash,
          role: account.role,
        },
      });
    }
    await materializeF07Fixtures(transaction, seedStartedAt, true);
  });
}

async function seedF06Fixtures(seedStartedAt: Date): Promise<void> {
  const passwordHash = await hashSeedPassword();
  await prisma.$transaction(async (transaction) => {
    for (const account of foundationAccounts) {
      const email = account.email.trim().toLowerCase();
      await transaction.user.upsert({
        where: { email },
        create: {
          email,
          name: account.name,
          passwordHash,
          role: account.role,
        },
        update: {
          name: account.name,
          passwordHash,
          role: account.role,
        },
      });
    }

    const f06EventIds = f06EventFixtures.map(({ id }) => id);
    await transaction.foundationJob.deleteMany({
      where: { ticket: { eventId: { in: f06EventIds } } },
    });
    await transaction.ticket.deleteMany({
      where: { eventId: { in: f06EventIds } },
    });
    await deleteCancellationSnapshots(transaction, f06EventIds);
    await transaction.event.deleteMany({
      where: { id: { in: f06EventIds } },
    });

    for (const fixture of f06EventFixtures) {
      await upsertEventFixture(
        transaction,
        { ...fixture, name: fixture.handle },
        seedStartedAt,
        true,
      );
    }
    for (const fixture of f06TicketFixtures) {
      const participant = fixture.participantEmail
        ? await transaction.user.findUniqueOrThrow({
            where: { email: fixture.participantEmail },
          })
        : null;
      await transaction.ticket.create({
        data: {
          id: fixture.id,
          eventId: fixture.eventId,
          channel: fixture.channel,
          participantId: participant?.id,
          buyerEmail: fixture.buyerEmail,
          priceCents: fixture.priceCents,
          code: fixture.code,
          status: fixture.status,
          checkedIn: false,
          checkedInAt: null,
          createdAt: seedStartedAt,
        },
      });
    }
    const pendingTicket = f06TicketFixtures.find(
      ({ handle }) => handle === 'partner-ticket',
    );
    if (!pendingTicket) throw new Error('F06 partner ticket is missing');
    await transaction.foundationJob.create({
      data: {
        id: f06PendingPaymentJobId,
        kind: 'process_payment',
        payload: { cardSuffix: '0004' },
        ticketId: pendingTicket.id,
        status: 'pending',
        attempts: 0,
        availableAt: new Date('9999-12-31T00:00:00.000Z'),
        createdAt: seedStartedAt,
      },
    });
    await materializeCancellationSnapshots(
      transaction,
      f06EventFixtures,
    );
  });
}

async function seedF08Fixtures(): Promise<void> {
  const passwordHash = await hashSeedPassword();
  await prisma.$transaction(async (transaction) => {
    for (const account of foundationAccounts) {
      const email = account.email.trim().toLowerCase();
      await transaction.user.upsert({
        where: { email },
        create: {
          email,
          name: account.name,
          passwordHash,
          role: account.role,
        },
        update: {
          name: account.name,
          passwordHash,
          role: account.role,
        },
      });
    }

    const eventIds = f08EventFixtures.map(({ id }) => id);
    await transaction.foundationJob.deleteMany({
      where: { ticket: { eventId: { in: eventIds } } },
    });
    await transaction.ticket.deleteMany({
      where: { eventId: { in: eventIds } },
    });
    await deleteCancellationSnapshots(transaction, eventIds);
    await transaction.event.deleteMany({
      where: { id: { in: eventIds } },
    });

    for (const fixture of f08EventFixtures) {
      const owner = await transaction.user.findUniqueOrThrow({
        where: { email: fixture.ownerEmail },
      });
      await transaction.event.create({
        data: {
          id: fixture.id,
          ownerId: owner.id,
          name: fixture.handle,
          startsAt: fixture.startsAt,
          location: fixture.location,
          capacity: fixture.capacity,
          occupiedSeats: fixture.occupiedSeats,
          priceCents: fixture.priceCents,
          status: fixture.status,
          cancelledAt:
            fixture.status === 'cancelled' ? f08CancellationAt : null,
          cancelledById:
            fixture.status === 'cancelled' ? owner.id : null,
        },
      });
    }

    for (const fixture of f08TicketFixtures) {
      const participant = fixture.participantEmail
        ? await transaction.user.findUniqueOrThrow({
            where: { email: fixture.participantEmail },
          })
        : null;
      await transaction.ticket.create({
        data: {
          id: fixture.id,
          eventId: fixture.eventId,
          participantId: participant?.id ?? null,
          channel: fixture.channel,
          buyerEmail: fixture.buyerEmail,
          priceCents: fixture.priceCents,
          code: fixture.code,
          status: fixture.status,
          checkedIn: fixture.checkedIn,
          checkedInAt: fixture.checkedIn ? f08CancellationAt : null,
        },
      });
      if (fixture.job) {
        await transaction.foundationJob.create({
          data: {
            id: fixture.job.id,
            kind: 'process_payment',
            payload: { cardSuffix: fixture.job.cardSuffix },
            ticketId: fixture.id,
            status: fixture.job.status,
            attempts: 0,
            availableAt: new Date('9999-12-31T00:00:00.000Z'),
          },
        });
      }
    }

    const cancelledEvent = f08EventFixtures.find(
      ({ handle }) => handle === 'cancelled-event',
    );
    if (!cancelledEvent) {
      throw new Error('F08 cancelled event fixture is missing');
    }
    const cancelledBy = await transaction.user.findUniqueOrThrow({
      where: { email: cancelledEvent.ownerEmail },
    });
    await transaction.eventCancellationEvent.create({
      data: {
        id: f08CancellationEventId,
        eventId: cancelledEvent.id,
        actorId: cancelledBy.id,
        cancelledAt: f08CancellationAt,
        refundedCount: 2,
        cancelledCount: 1,
      },
    });
  });
}

async function hashSeedPassword(): Promise<string> {
  return hash(process.env['SEED_PASSWORD'] ?? DEFAULT_SEED_PASSWORD, {
    memoryCost: 65_536,
    timeCost: 3,
    parallelism: 1,
  });
}

async function upsertEventFixture(
  transaction: Prisma.TransactionClient,
  fixture: EventFixture,
  seedStartedAt: Date,
  refreshExisting: boolean,
): Promise<void> {
  const owner = await transaction.user.findUniqueOrThrow({
    where: { email: fixture.ownerEmail },
  });
  const startsAt = futureStart(fixture.startsInDays, seedStartedAt);
  const values = {
    ownerId: owner.id,
    name: fixture.name,
    startsAt,
    location: fixture.location,
    capacity: fixture.capacity,
    occupiedSeats: fixture.occupiedSeats,
    priceCents: fixture.priceCents,
    status: fixture.status,
    cancelledAt: fixture.status === 'cancelled' ? seedStartedAt : null,
    cancelledById: fixture.status === 'cancelled' ? owner.id : null,
  };
  const existing = refreshExisting
    ? null
    : await transaction.event.findUnique({
        where: { id: fixture.id },
        select: { startsAt: true },
      });
  const update =
    refreshExisting
      ? values
      : !existing || existing.startsAt <= seedStartedAt
        ? { startsAt }
        : {};

  await transaction.event.upsert({
    where: { id: fixture.id },
    create: { id: fixture.id, ...values },
    update,
  });
}

async function materializeCancellationSnapshots(
  transaction: Prisma.TransactionClient,
  fixtures: ReadonlyArray<EventFixture>,
): Promise<void> {
  for (const fixture of fixtures) {
    if (fixture.status !== 'cancelled') continue;

    const event = await transaction.event.findUniqueOrThrow({
      where: { id: fixture.id },
      select: { cancelledAt: true, cancelledById: true },
    });
    if (!event.cancelledAt || !event.cancelledById) {
      throw new Error(
        `Cancelled fixture ${fixture.id} is missing cancellation data`,
      );
    }
    const [refundedCount, cancelledCount] = await Promise.all([
      transaction.ticket.count({
        where: { eventId: fixture.id, status: 'refunded' },
      }),
      transaction.ticket.count({
        where: { eventId: fixture.id, status: 'cancelled' },
      }),
    ]);
    await transaction.eventCancellationEvent.upsert({
      where: { eventId: fixture.id },
      create: {
        id: fixture.id,
        eventId: fixture.id,
        actorId: event.cancelledById,
        cancelledAt: event.cancelledAt,
        refundedCount,
        cancelledCount,
      },
      update: {},
    });
  }
}

async function deleteCancellationSnapshots(
  transaction: Prisma.TransactionClient,
  eventIds: string[],
): Promise<void> {
  await transaction.$executeRawUnsafe(
    'ALTER TABLE "event_cancellation_events" DISABLE TRIGGER "trg_event_cancellation_events_append_only"',
  );
  await deleteCancellationRows(transaction, eventIds);
  await transaction.$executeRawUnsafe(
    'ALTER TABLE "event_cancellation_events" ENABLE TRIGGER "trg_event_cancellation_events_append_only"',
  );
}

async function deleteCancellationRows(
  transaction: Prisma.TransactionClient,
  eventIds: string[],
): Promise<void> {
  if (eventIds.length === 0) return;
  const uuids = eventIds.map((id) => `'${id}'::uuid`).join(', ');
  await transaction.$executeRawUnsafe(
    `DELETE FROM "event_cancellation_events" WHERE "event_id" IN (${uuids})`,
  );
}

function f04PaymentAvailableAt(
  seedStartedAt: Date,
  activate: boolean,
): Date {
  return activate ? seedStartedAt : new Date('9999-12-31T00:00:00.000Z');
}

function futureStart(days: number, from: Date): Date {
  return new Date(from.getTime() + days * 86_400_000);
}

function databaseSchema(url: string): string | undefined {
  return new URL(url).searchParams.get('schema') ?? undefined;
}

let seedError: unknown;
let seedFailed = false;
try {
  await seed();
} catch (error) {
  seedFailed = true;
  seedError = error;
} finally {
  try {
    await prisma.$disconnect();
  } catch (error) {
    seedError = seedFailed
      ? new AggregateError([seedError, error], 'Seed and cleanup failed')
      : error;
    seedFailed = true;
  }
}
if (seedFailed) throw seedError;
