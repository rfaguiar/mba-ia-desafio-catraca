import { EmailAlreadyTakenError } from '../../../domain/identity/errors.js';
import type { User } from '../../../domain/identity/user.entity.js';
import type { UserRepository } from '../../../domain/identity/user.repository.js';

export class UserInMemoryRepository implements UserRepository {
  private readonly users = new Map<string, User>();

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    return [...this.users.values()].find(
      (user) => user.email === normalized,
    ) ?? null;
  }

  async save(user: User): Promise<void> {
    const duplicate = [...this.users.values()].find(
      (existing) => existing.email === user.email && existing.id !== user.id,
    );
    if (duplicate) throw new EmailAlreadyTakenError();
    this.users.set(user.id, user);
  }

  async delete(id: string): Promise<void> {
    this.users.delete(id);
  }
}
