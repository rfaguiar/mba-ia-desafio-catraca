import type { PrismaClient } from '../../../../generated/client/client.js';
import { EmailAlreadyTakenError } from '../../../domain/identity/errors.js';
import type { User } from '../../../domain/identity/user.entity.js';
import type { UserRepository } from '../../../domain/identity/user.repository.js';
import { activePrismaClient } from '../../persistence/prisma-transaction-context.js';
import { toDomain, toPersistence } from './user.mapper.js';

export class UserPrismaRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<User | null> {
    const row = await activePrismaClient(this.prisma).user.findUnique({
      where: { id },
    });
    return row ? toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await activePrismaClient(this.prisma).user.findFirst({
      where: { email: email.trim().toLowerCase() },
    });
    return row ? toDomain(row) : null;
  }

  async save(user: User): Promise<void> {
    const data = toPersistence(user);

    try {
      await activePrismaClient(this.prisma).user.upsert({
        where: { id: user.id },
        create: data,
        update: data,
      });
    } catch (error) {
      if (isUniqueEmailConstraint(error)) {
        throw new EmailAlreadyTakenError();
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).user.deleteMany({ where: { id } });
  }
}

function isUniqueEmailConstraint(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('code' in error)) return false;
  if (error.code !== 'P2002') return false;
  if (!('meta' in error) || !error.meta || typeof error.meta !== 'object') return false;
  const meta = error.meta;
  const target = 'target' in meta ? meta.target : adapterConstraint(meta);
  return (
    target === 'uq_users_email' ||
    (Array.isArray(target) && target.includes('email'))
  );
}

function adapterConstraint(meta: object): unknown {
  if (!('driverAdapterError' in meta)) return undefined;
  const adapterError = meta.driverAdapterError;
  if (!adapterError || typeof adapterError !== 'object') return undefined;
  if (!('cause' in adapterError)) return undefined;
  const cause = adapterError.cause;
  if (!cause || typeof cause !== 'object' || !('constraint' in cause)) {
    return undefined;
  }
  const constraint = cause.constraint;
  if (!constraint || typeof constraint !== 'object' || !('index' in constraint)) {
    return undefined;
  }
  return constraint.index;
}
