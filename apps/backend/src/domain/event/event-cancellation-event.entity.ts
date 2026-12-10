import { Id } from '../_shared/id.vo.js';
import { UserId } from '../identity/user-id.vo.js';
import { EventCancellation } from './event-cancellation.vo.js';
import { EventId } from './event-id.vo.js';

const EVENT_TYPE = 'event.cancelled.v1' as const;
const AGGREGATE_VERSION = 1 as const;

type CreateEventCancellationEventInput = {
  cancellation: EventCancellation;
  actorId: string;
};

type RestoreEventCancellationEventInput = {
  id: string;
  eventId: string;
  actorId: string;
  occurredAt: Date;
  refundedCount: number;
  cancelledCount: number;
};

export class EventCancellationEvent {
  readonly type = EVENT_TYPE;
  readonly aggregateVersion = AGGREGATE_VERSION;

  private constructor(
    private readonly _id: Id,
    private readonly _eventId: EventId,
    private readonly _actorId: UserId,
    private readonly _occurredAt: Date,
    readonly refundedCount: number,
    readonly cancelledCount: number,
  ) {}

  static create(
    input: CreateEventCancellationEventInput,
  ): EventCancellationEvent {
    return new EventCancellationEvent(
      Id.generate(),
      EventId.from(input.cancellation.eventId),
      UserId.from(input.actorId),
      input.cancellation.cancelledAt,
      input.cancellation.refundedCount,
      input.cancellation.cancelledCount,
    );
  }

  static restore(
    input: RestoreEventCancellationEventInput,
  ): EventCancellationEvent {
    const cancellation = EventCancellation.restore({
      eventId: input.eventId,
      cancelledAt: input.occurredAt,
      refundedCount: input.refundedCount,
      cancelledCount: input.cancelledCount,
    });

    return new EventCancellationEvent(
      Id.from(input.id),
      EventId.from(cancellation.eventId),
      UserId.from(input.actorId),
      cancellation.cancelledAt,
      cancellation.refundedCount,
      cancellation.cancelledCount,
    );
  }

  get id(): string {
    return this._id.value;
  }

  get eventId(): string {
    return this._eventId.value;
  }

  get actorId(): string {
    return this._actorId.value;
  }

  get occurredAt(): Date {
    return new Date(this._occurredAt);
  }

  equals(other: EventCancellationEvent): boolean {
    return this._id.equals(other._id);
  }

  toJSON(): never {
    throw new Error('Do not serialize EventCancellationEvent directly.');
  }
}
