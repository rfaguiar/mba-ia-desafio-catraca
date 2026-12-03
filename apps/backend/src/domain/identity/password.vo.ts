import { InvalidPasswordError } from './errors.js';

export class Password {
  private constructor(readonly value: string) {}

  static create(raw: string): Password {
    if (raw.length < 8 || raw.length > 128) {
      throw new InvalidPasswordError();
    }

    return new Password(raw);
  }
}
