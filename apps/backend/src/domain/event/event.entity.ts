import { UserId } from '../identity/user-id.vo.js';
import { EventCapacity } from './event-capacity.vo.js';
import { EventId } from './event-id.vo.js';
import { EventLocation } from './event-location.vo.js';
import { EventName } from './event-name.vo.js';
import { EventOperabilityPolicy } from './event-operability.policy.js';
import { EventPrice } from './event-price.vo.js';
import {
  EventStatus,
  type EventStatusValue,
} from './event-status.vo.js';
import {
  EventNotOperableError,
  EventStartNotInFutureError,
  InvalidEventCancellationError,
} from './errors.js';

type CreateEventInput = {
  ownerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  priceCents: number;
  now: Date;
};

type RestoreEventInput = {
  id: string;
  ownerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  occupiedSeats: number;
  priceCents: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  cancelledAt?: Date | null;
};

type UpdateEventInput = {
  name?: string;
  startsAt?: Date;
  location?: string;
  capacity?: number;
  priceCents?: number;
  now: Date;
};

export class Event {
  private constructor(
    private readonly _id: EventId,
    private readonly _ownerId: UserId,
    private _name: EventName,
    private _startsAt: Date,
    private _location: EventLocation,
    private _capacity: EventCapacity,
    private _occupiedSeats: number,
    private _price: EventPrice,
    private _status: EventStatus,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
    private _cancelledAt: Date | null,
  ) {}

  static create(input: CreateEventInput): Event {
    if (
      Number.isNaN(input.startsAt.getTime()) ||
      input.startsAt.getTime() <= input.now.getTime()
    ) {
      throw new EventStartNotInFutureError();
    }

    return new Event(
      EventId.generate(),
      UserId.from(input.ownerId),
      EventName.create(input.name),
      new Date(input.startsAt),
      EventLocation.create(input.location),
      EventCapacity.create(input.capacity),
      0,
      EventPrice.create(input.priceCents),
      EventStatus.draft(),
      new Date(input.now),
      new Date(input.now),
      null,
    );
  }

  static restore(input: RestoreEventInput): Event {
    return new Event(
      EventId.from(input.id),
      UserId.from(input.ownerId),
      EventName.fromTrusted(input.name),
      new Date(input.startsAt),
      EventLocation.fromTrusted(input.location),
      EventCapacity.fromTrusted(input.capacity),
      input.occupiedSeats,
      EventPrice.fromTrusted(input.priceCents),
      EventStatus.create(input.status),
      new Date(input.createdAt),
      new Date(input.updatedAt),
      input.cancelledAt === undefined || input.cancelledAt === null
        ? null
        : new Date(input.cancelledAt),
    );
  }

  update(input: UpdateEventInput): void {
    if (!EventOperabilityPolicy.canEdit(this.status)) {
      throw new EventNotOperableError();
    }

    const startsAt = input.startsAt ?? this.startsAt;
    if (
      Number.isNaN(startsAt.getTime()) ||
      startsAt.getTime() <= input.now.getTime()
    ) {
      throw new EventStartNotInFutureError();
    }

    const name = input.name === undefined
      ? this._name
      : EventName.create(input.name);
    const location = input.location === undefined
      ? this._location
      : EventLocation.create(input.location);
    const capacity = input.capacity === undefined
      ? this._capacity
      : EventCapacity.create(input.capacity, this.occupiedSeats);
    const price = input.priceCents === undefined
      ? this._price
      : EventPrice.create(input.priceCents);

    this._name = name;
    this._startsAt = new Date(startsAt);
    this._location = location;
    this._capacity = capacity;
    this._price = price;
    this._updatedAt = new Date(input.now);
  }

  publish(now: Date): void {
    this._status = this._status.publish();
    this._updatedAt = new Date(now);
  }

  cancel(cancelledAt: Date): void {
    const cancellationInstant = new Date(cancelledAt);
    if (Number.isNaN(cancellationInstant.getTime())) {
      throw new InvalidEventCancellationError();
    }

    this._status = this._status.cancel();
    this._occupiedSeats = 0;
    this._cancelledAt = cancellationInstant;
    this._updatedAt = cancellationInstant;
  }

  get id(): string {
    return this._id.value;
  }

  get ownerId(): string {
    return this._ownerId.value;
  }

  get name(): string {
    return this._name.value;
  }

  get startsAt(): Date {
    return new Date(this._startsAt);
  }

  get location(): string {
    return this._location.value;
  }

  get capacity(): number {
    return this._capacity.value;
  }

  get occupiedSeats(): number {
    return this._occupiedSeats;
  }

  get availableSeats(): number {
    if (this.status === 'cancelled') return 0;
    return this.capacity - this.occupiedSeats;
  }

  get priceCents(): number {
    return this._price.value;
  }

  get status(): EventStatusValue {
    return this._status.value;
  }

  get createdAt(): Date {
    return new Date(this._createdAt);
  }

  get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  get cancelledAt(): Date | null {
    return this._cancelledAt === null ? null : new Date(this._cancelledAt);
  }

  toJSON(): never {
    throw new Error('Do not serialize Event directly. Use an application DTO.');
  }
}
