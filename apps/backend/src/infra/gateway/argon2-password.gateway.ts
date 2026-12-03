import { hash, verify } from 'argon2';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';

export type Argon2PasswordOptions = {
  memoryCost: number;
  timeCost: number;
  parallelism: number;
};

export class Argon2PasswordGateway implements PasswordHasherGateway {
  constructor(private readonly options: Argon2PasswordOptions) {}

  async hash(password: string): Promise<string> {
    return hash(password, {
      memoryCost: this.options.memoryCost,
      timeCost: this.options.timeCost,
      parallelism: this.options.parallelism,
    });
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    if (!passwordHash.startsWith('$argon2')) return false;

    try {
      return await verify(passwordHash, password);
    } catch (error) {
      if (error instanceof TypeError) return false;
      throw error;
    }
  }
}
