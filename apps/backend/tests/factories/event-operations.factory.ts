import type { Prisma } from '../../generated/client/client.js';
import {
  materializeF07Fixtures,
} from '../../prisma/f07-fixtures.js';

export async function materializeEventOperations(
  transaction: Prisma.TransactionClient,
  now: Date,
  reset: boolean,
): Promise<void> {
  await materializeF07Fixtures(transaction, now, reset);
}
