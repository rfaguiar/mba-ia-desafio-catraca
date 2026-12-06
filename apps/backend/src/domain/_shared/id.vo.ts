import { randomUUID } from 'node:crypto';
import { InvalidIdError } from './errors.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class Id {
  readonly value: string;

  protected constructor(value: string) {
    this.value = value.toLowerCase();
  }

  static generate(): Id {
    return new Id(randomUUID());
  }

  static from(value: string): Id {
    if (!UUID_PATTERN.test(value)) throw new InvalidIdError(value);
    return new Id(value);
  }

  static isValid(value: string): boolean {
    return UUID_PATTERN.test(value);
  }

  equals(other: Id): boolean {
    return this.value === other.value && this.constructor === other.constructor;
  }
}
