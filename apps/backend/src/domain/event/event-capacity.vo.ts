import {
  CapacityBelowOccupiedError,
  InvalidEventCapacityError,
} from './errors.js';

export class EventCapacity {
  private constructor(readonly value: number) {}

  static create(value: number, occupiedSeats = 0): EventCapacity {
    if (
      !Number.isSafeInteger(value) ||
      value < 1 ||
      value > 2_147_483_647
    ) {
      throw new InvalidEventCapacityError();
    }
    if (!Number.isSafeInteger(occupiedSeats) || occupiedSeats < 0) {
      throw new InvalidEventCapacityError();
    }
    if (value < occupiedSeats) {
      throw new CapacityBelowOccupiedError(occupiedSeats);
    }
    return new EventCapacity(value);
  }

  static fromTrusted(value: number): EventCapacity {
    return new EventCapacity(value);
  }

  equals(other: EventCapacity): boolean {
    return this.value === other.value;
  }
}
