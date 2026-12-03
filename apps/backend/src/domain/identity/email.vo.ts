import { z } from 'zod';
import { InvalidEmailError } from './errors.js';

const emailSchema = z.string().trim().toLowerCase().email().max(320);

export class Email {
  private constructor(readonly value: string) {}

  static create(raw: string): Email {
    const parsed = emailSchema.safeParse(raw);
    if (!parsed.success) throw new InvalidEmailError(raw);
    return new Email(parsed.data);
  }

  static fromTrusted(value: string): Email {
    return new Email(value);
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }
}
