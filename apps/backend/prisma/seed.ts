import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'argon2';
import { PrismaClient } from '../generated/client/client.js';
import { eventFixtures } from './event-fixtures.js';

const DEFAULT_SEED_PASSWORD = 'Catraca123!';

const accounts = [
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

const preparationJobId = '00000000-0000-4000-8000-000000000001';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to seed the foundation');
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function seed(): Promise<void> {
  const seedStartedAt = new Date();
  const passwordHash = await hash(
    process.env['SEED_PASSWORD'] ?? DEFAULT_SEED_PASSWORD,
    {
      memoryCost: 65_536,
      timeCost: 3,
      parallelism: 1,
    },
  );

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
      const owner = await transaction.user.findUnique({
        where: { email: fixture.ownerEmail },
      });
      if (!owner) {
        throw new Error(`Event fixture owner is missing: ${fixture.ownerEmail}`);
      }
      const existing = await transaction.event.findUnique({
        where: { id: fixture.id },
        select: { startsAt: true },
      });
      const startsAt = futureStart(fixture.startsInDays, seedStartedAt);
      const update =
        existing && existing.startsAt > seedStartedAt
          ? {}
          : { startsAt };

      await transaction.event.upsert({
        where: { id: fixture.id },
        create: {
          id: fixture.id,
          ownerId: owner.id,
          name: fixture.name,
          startsAt,
          location: fixture.location,
          capacity: fixture.capacity,
          occupiedSeats: fixture.occupiedSeats,
          priceCents: fixture.priceCents,
          status: fixture.status,
        },
        update,
      });
    }
  });
}

function futureStart(days: number, from: Date): Date {
  return new Date(from.getTime() + days * 86_400_000);
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
