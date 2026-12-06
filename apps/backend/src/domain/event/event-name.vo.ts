import { InvalidEventNameError } from './errors.js';

export class EventName {
  private constructor(readonly value: string) {}

  static create(raw: string): EventName {
    const value = raw.trim();
    const length = [...value].length;
    if (length < 2 || length > 120) throw new InvalidEventNameError();
    return new EventName(value);
  }

  static fromTrusted(value: string): EventName {
    return new EventName(value);
  }

  equals(other: EventName): boolean {
    return this.value === other.value;
  }
}
