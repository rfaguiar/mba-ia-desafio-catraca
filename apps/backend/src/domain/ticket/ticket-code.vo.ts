import { randomInt } from 'node:crypto';
import { InvalidTicketCodeError } from './errors.js';

const CODE_PATTERN = /^[A-Z0-9]{10}$/;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class TicketCode {
  private constructor(readonly value: string) {}

  static create(value: string): TicketCode {
    if (!CODE_PATTERN.test(value)) throw new InvalidTicketCodeError();
    return new TicketCode(value);
  }

  static generate(): TicketCode {
    const value = Array.from(
      { length: 10 },
      () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
    ).join('');
    return new TicketCode(value);
  }

  static fromTrusted(value: string): TicketCode {
    return new TicketCode(value);
  }

  equals(other: TicketCode): boolean {
    return this.value === other.value;
  }
}
