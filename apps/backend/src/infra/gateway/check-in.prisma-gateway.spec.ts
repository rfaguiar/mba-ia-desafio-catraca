import type { PrismaClient } from '../../../generated/client/client.js';
import { expect, test } from 'vitest';
import { TicketInvalidForEventError } from '../../domain/check-in/errors.js';
import { CheckInPrismaGateway } from './check-in.prisma-gateway.js';
import { EventOperationsPrismaQueries } from '../queries/check-in/event-operations.prisma-queries.js';

test('classifies an out-of-scope code before event state', async () => {
  const transaction = {
    ticket: {
      findUnique: async () => ({
        id: '00000000-0000-4000-8000-000000007021',
        eventId: '00000000-0000-4000-8000-000000007002',
        status: 'confirmed',
        checkedIn: false,
      }),
    },
  };
  const prisma = {
    $transaction: async (
      operation: (client: typeof transaction) => unknown,
    ) => operation(transaction),
  } as unknown as PrismaClient;
  const gateway = new CheckInPrismaGateway(
    prisma,
    new EventOperationsPrismaQueries(prisma),
  );

  await expect(
    gateway.checkIn({
      eventId: '00000000-0000-4000-8000-000000007001',
      ownerId: '00000000-0000-4000-8000-000000007100',
      code: 'F07OTHER01',
    }),
  ).rejects.toBeInstanceOf(TicketInvalidForEventError);
});
