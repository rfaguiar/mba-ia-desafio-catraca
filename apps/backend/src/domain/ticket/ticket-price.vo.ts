import { InvalidTicketPriceError } from './errors.js';

export class TicketPrice {
  private constructor(readonly value: number) {}

  static create(value: number): TicketPrice {
    if (
      !Number.isSafeInteger(value) ||
      value <= 0 ||
      value > 2_147_483_647
    ) {
      throw new InvalidTicketPriceError();
    }
    return new TicketPrice(value);
  }

  static fromTrusted(value: number): TicketPrice {
    return new TicketPrice(value);
  }

  equals(other: TicketPrice): boolean {
    return this.value === other.value;
  }
}
