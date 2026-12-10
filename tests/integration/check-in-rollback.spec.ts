import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';
import { EventNotFoundError } from '../../apps/backend/src/domain/event/errors.js';
import { CheckInPrismaGateway } from '../../apps/backend/src/infra/gateway/check-in.prisma-gateway.js';
import { EventOperationsPrismaQueries } from '../../apps/backend/src/infra/queries/check-in/event-operations.prisma-queries.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const operational = f07EventFixtures[0];
const unused = f07TicketFixtures[0];
let ownerId = '';

class FailingSnapshotQueries extends EventOperationsPrismaQueries {
  override async getSnapshotWith(): Promise<null> {
    return null;
  }
}

beforeAll(async () => {
  const event = await prisma.event.findUniqueOrThrow({
    where: { id: operational.id },
  });
  ownerId = event.ownerId;
  await prisma.ticket.update({
    where: { id: unused.id },
    data: { checkedIn: false, checkedInAt: null },
  });
});

afterAll(async () => {
  await prisma.ticket.update({
    where: { id: unused.id },
    data: { checkedIn: false, checkedInAt: null },
  });
  await prisma.$disconnect();
});

test('rolls back check-in when its post-update snapshot cannot be read', async () => {
  const gateway = new CheckInPrismaGateway(
    prisma,
    new FailingSnapshotQueries(prisma),
  );

  await expect(
    gateway.checkIn({
      eventId: operational.id,
      ownerId,
      code: unused.code,
    }),
  ).rejects.toBeInstanceOf(EventNotFoundError);
  await expect(
    prisma.ticket.findUniqueOrThrow({ where: { id: unused.id } }),
  ).resolves.toMatchObject({
    checkedIn: false,
    checkedInAt: null,
  });
});
