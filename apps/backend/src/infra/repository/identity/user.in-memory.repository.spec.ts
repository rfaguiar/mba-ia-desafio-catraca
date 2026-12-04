import { expect, test } from 'vitest';
import { EmailAlreadyTakenError } from '../../../domain/identity/errors.js';
import { User } from '../../../domain/identity/user.entity.js';
import { UserInMemoryRepository } from './user.in-memory.repository.js';

test('in-memory repository preserves unique email and delete semantics', async () => {
  const repository = new UserInMemoryRepository();
  const first = createUser('first@memory.test');
  const duplicate = createUser('FIRST@MEMORY.TEST');

  await repository.save(first);
  await expect(repository.save(duplicate)).rejects.toBeInstanceOf(
    EmailAlreadyTakenError,
  );
  await expect(repository.findByEmail('FIRST@MEMORY.TEST')).resolves.toBe(first);

  await repository.delete(first.id);
  await expect(repository.findById(first.id)).resolves.toBeNull();
});

function createUser(email: string): User {
  return User.create({
    name: 'Memory User',
    email,
    password: 'SenhaSegura123',
    passwordHash: '$argon2id$memory',
  });
}
