import { UserId } from '../identity/user-id.vo.js';
import { EventCapacity } from './event-capacity.vo.js';
import { EventId } from './event-id.vo.js';
import { EventLocation } from './event-location.vo.js';
import { EventName } from './event-name.vo.js';
import { EventPrice } from './event-price.vo.js';
import {
  EventStatus,
  type EventStatusValue,
} from './event-status.vo.js';
import { EventStartNotInFutureError } from './errors.js';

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
};

export class Event {
  private constructor(
    private readonly _id: EventId,
    private readonly _ownerId: UserId,
    private readonly _name: EventName,
    private readonly _startsAt: Date,
    private readonly _location: EventLocation,
    private readonly _capacity: EventCapacity,
    private readonly _occupiedSeats: number,
    private readonly _price: EventPrice,
    private readonly _status: EventStatus,
    private readonly _createdAt: Date,
    private readonly _updatedAt: Date,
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
    );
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

  toJSON(): never {
    throw new Error('Do not serialize Event directly. Use an application DTO.');
  }
}
