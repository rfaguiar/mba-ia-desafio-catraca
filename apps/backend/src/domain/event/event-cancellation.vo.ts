import { EventId } from './event-id.vo.js';
import { InvalidEventCancellationError } from './errors.js';

const MAX_COUNT = 2_147_483_647;

export type EventCancellationSnapshot = Readonly<{
  eventId: string;
  status: 'cancelled';
  cancelledAt: Date;
  refundedCount: number;
  cancelledCount: number;
  availableSeats: 0;
  revenueCents: 0;
  idempotent: boolean;
}>;

type EventCancellationInput = {
  eventId: string;
  cancelledAt: Date;
  refundedCount: number;
  cancelledCount: number;
};

export class EventCancellation {
  private constructor(
    private readonly _eventId: EventId,
    private readonly _cancelledAt: Date,
    readonly refundedCount: number,
    readonly cancelledCount: number,
  ) {}

  static create(input: EventCancellationInput): EventCancellation {
    if (
      !isValidCount(input.refundedCount) ||
      !isValidCount(input.cancelledCount) ||
      Number.isNaN(input.cancelledAt.getTime())
    ) {
      throw new InvalidEventCancellationError();
    }

    return new EventCancellation(
      EventId.from(input.eventId),
      new Date(input.cancelledAt),
      input.refundedCount,
      input.cancelledCount,
    );
  }

  static restore(input: EventCancellationInput): EventCancellation {
    return EventCancellation.create(input);
  }

  get eventId(): string {
    return this._eventId.value;
  }

  get cancelledAt(): Date {
    return new Date(this._cancelledAt);
  }

  toSnapshot(idempotent: boolean): EventCancellationSnapshot {
    return {
      eventId: this.eventId,
      status: 'cancelled',
      cancelledAt: this.cancelledAt,
      refundedCount: this.refundedCount,
      cancelledCount: this.cancelledCount,
      availableSeats: 0,
      revenueCents: 0,
      idempotent,
    };
  }

  equals(other: EventCancellation): boolean {
    return (
      this.eventId === other.eventId &&
      this.cancelledAt.getTime() === other.cancelledAt.getTime() &&
      this.refundedCount === other.refundedCount &&
      this.cancelledCount === other.cancelledCount
    );
  }
}

function isValidCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_COUNT;
}
