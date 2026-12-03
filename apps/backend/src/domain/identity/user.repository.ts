import type { User } from './user.entity.js';

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** Throws EmailAlreadyTakenError when the normalized email already exists. */
  save(user: User): Promise<void>;
  delete(id: string): Promise<void>;
}
