import { InvalidCardError } from './errors.js';

const CARD_NUMBER_PATTERN = /^\d{16}$/;

export class CardNumber {
  readonly #digits: string;

  private constructor(digits: string) {
    this.#digits = digits;
  }

  static create(value: string): CardNumber {
    if (!CARD_NUMBER_PATTERN.test(value)) throw new InvalidCardError();
    return new CardNumber(value);
  }

  get suffix(): string {
    return this.#digits.slice(-4);
  }

  equals(other: CardNumber): boolean {
    return this.#digits === other.#digits;
  }

  toJSON(): never {
    throw new Error('Card number cannot be serialized.');
  }
}
