import { InvalidPasswordError } from './errors.js';

export class Password {
  private constructor(readonly value: string) {}

  static create(raw: string): Password {
    const length = [...raw].length;
    if (length < 8 || length > 128) {
      throw new InvalidPasswordError();
    }

    return new Password(raw);
  }

  equals(other: Password): boolean {
    return this.value === other.value;
  }
}
