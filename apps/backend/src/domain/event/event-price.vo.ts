import { InvalidEventPriceError } from './errors.js';

export class EventPrice {
  private constructor(readonly value: number) {}

  static create(value: number): EventPrice {
    if (
      !Number.isSafeInteger(value) ||
      value <= 0 ||
      value > 2_147_483_647
    ) {
      throw new InvalidEventPriceError();
    }
    return new EventPrice(value);
  }

  static fromTrusted(value: number): EventPrice {
    return new EventPrice(value);
  }

  equals(other: EventPrice): boolean {
    return this.value === other.value;
  }
}
