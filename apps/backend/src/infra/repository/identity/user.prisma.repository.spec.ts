import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../../generated/client/client.js';
import { EmailAlreadyTakenError } from '../../../domain/identity/errors.js';
import { User } from '../../../domain/identity/user.entity.js';
import { UserPrismaRepository } from './user.prisma.repository.js';

const databaseUrl =
  'postgresql://catraca:catraca@127.0.0.1:5433/catraca?schema=public';
const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });
const repository = new UserPrismaRepository(prisma);

describe('UserPrismaRepository', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: {
        email: {
          endsWith: '@repository.test',
        },
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  test('round-trips identity and finds normalized email', async () => {
    const user = User.create({
      name: 'Persisted User',
      email: 'persisted@repository.test',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$persisted',
    });

    await repository.save(user);

    const byId = await repository.findById(user.id);
    const byEmail = await repository.findByEmail('PERSISTED@REPOSITORY.TEST');
    expect(byId).toMatchObject({ id: user.id, email: user.email });
    expect(byEmail).toMatchObject({ id: user.id, role: 'participant' });
  });

  test('translates the database email constraint to domain conflict', async () => {
    const first = User.create({
      name: 'First User',
      email: 'duplicate@repository.test',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$first',
    });
    const duplicate = User.create({
      name: 'Duplicate User',
      email: 'duplicate@repository.test',
      password: 'SenhaSegura456',
      passwordHash: '$argon2id$duplicate',
    });
    await repository.save(first);

    await expect(repository.save(duplicate)).rejects.toBeInstanceOf(
      EmailAlreadyTakenError,
    );
  });

  test('deletes a persisted identity', async () => {
    const user = User.create({
      name: 'Deleted User',
      email: 'deleted@repository.test',
      password: 'SenhaSegura123',
      passwordHash: '$argon2id$deleted',
    });
    await repository.save(user);

    await repository.delete(user.id);

    await expect(repository.findById(user.id)).resolves.toBeNull();
  });
});
