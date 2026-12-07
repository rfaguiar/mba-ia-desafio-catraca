import { z } from 'zod';
import { InvalidBuyerEmailError } from './errors.js';

const emailSchema = z.string().trim().toLowerCase().email().max(320);

export class BuyerEmail {
  private constructor(readonly value: string) {}

  static create(value: string): BuyerEmail {
    const parsed = emailSchema.safeParse(value);
    if (!parsed.success) throw new InvalidBuyerEmailError();
    return new BuyerEmail(parsed.data);
  }

  static fromTrusted(value: string): BuyerEmail {
    return new BuyerEmail(value);
  }

  equals(other: BuyerEmail): boolean {
    return this.value === other.value;
  }
}
