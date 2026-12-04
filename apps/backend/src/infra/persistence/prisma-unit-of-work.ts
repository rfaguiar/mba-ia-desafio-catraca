import type { PrismaClient } from '../../../generated/client/client.js';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import { runWithPrismaTransaction } from './prisma-transaction-context.js';

export class PrismaUnitOfWork implements UnitOfWork {
  constructor(private readonly prisma: PrismaClient) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    return this.prisma.$transaction((transaction) =>
      runWithPrismaTransaction(transaction, work),
    );
  }
}
