import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'argon2';
import { PrismaClient } from '../generated/client/client.js';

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

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to seed the foundation');
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function seed(): Promise<void> {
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
  });
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
