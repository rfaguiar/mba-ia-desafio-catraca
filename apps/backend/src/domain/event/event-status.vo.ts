import {
  EventNotOperableError,
  InvalidEventStatusError,
} from './errors.js';
import { EventOperabilityPolicy } from './event-operability.policy.js';

export const eventStatuses = ['draft', 'published', 'cancelled'] as const;

export type EventStatusValue = (typeof eventStatuses)[number];

export class EventStatus {
  private constructor(readonly value: EventStatusValue) {}

  static create(value: string): EventStatus {
    if (!eventStatuses.includes(value as EventStatusValue)) {
      throw new InvalidEventStatusError(value);
    }
    return new EventStatus(value as EventStatusValue);
  }

  static draft(): EventStatus {
    return new EventStatus('draft');
  }

  publish(): EventStatus {
    if (!EventOperabilityPolicy.canPublish(this.value)) {
      throw new EventNotOperableError();
    }
    return new EventStatus('published');
  }

  cancel(): EventStatus {
    if (this.value !== 'published') throw new EventNotOperableError();
    return new EventStatus('cancelled');
  }

  equals(other: EventStatus): boolean {
    return this.value === other.value;
  }
}
