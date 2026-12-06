import { InvalidEventLocationError } from './errors.js';

export class EventLocation {
  private constructor(readonly value: string) {}

  static create(raw: string): EventLocation {
    const value = raw.trim();
    const length = [...value].length;
    if (length < 2 || length > 300) throw new InvalidEventLocationError();
    return new EventLocation(value);
  }

  static fromTrusted(value: string): EventLocation {
    return new EventLocation(value);
  }

  equals(other: EventLocation): boolean {
    return this.value === other.value;
  }
}
