import { describe, expect, test } from 'vitest';
import { requirePrismaTransaction } from './prisma-transaction-context.js';

describe('Prisma transaction context', () => {
  test('rejects operations that require a row lock outside a transaction', () => {
    expect(() => requirePrismaTransaction()).toThrow(
      'A Prisma transaction is required for this operation',
    );
  });
});
