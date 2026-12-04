import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma, PrismaClient } from '../../../generated/client/client.js';

const transactionContext = new AsyncLocalStorage<Prisma.TransactionClient>();

export function activePrismaClient(
  fallback: PrismaClient,
): PrismaClient | Prisma.TransactionClient {
  return transactionContext.getStore() ?? fallback;
}

export function runWithPrismaTransaction<T>(
  transaction: Prisma.TransactionClient,
  work: () => Promise<T>,
): Promise<T> {
  return transactionContext.run(transaction, work);
}
