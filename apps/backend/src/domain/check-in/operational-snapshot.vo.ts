import { DomainError } from '../_shared/errors.js';

export type OperationalSnapshotInput = {
  eventId: string;
  eventStatus: 'published' | 'cancelled';
  confirmed: number;
  pending: number;
  checkIns: number;
  availableSeats: number;
  revenueCents: number;
  refunded: number;
  checkedAt: Date;
};

export class OperationalSnapshot {
  private constructor(
    readonly eventId: string,
    readonly eventStatus: 'published' | 'cancelled',
    readonly confirmed: number,
    readonly pending: number,
    readonly checkIns: number,
    readonly availableSeats: number,
    readonly revenueCents: number,
    readonly refunded: number,
    private readonly _checkedAt: Date,
  ) {}

  static create(input: OperationalSnapshotInput): OperationalSnapshot {
    const counters = [
      input.confirmed,
      input.pending,
      input.checkIns,
      input.availableSeats,
      input.revenueCents,
      input.refunded,
    ];
    if (
      input.eventId.length === 0 ||
      (input.eventStatus === 'cancelled' && input.availableSeats !== 0) ||
      counters.some(
        (value) => !Number.isSafeInteger(value) || value < 0,
      ) ||
      input.checkIns > input.confirmed ||
      Number.isNaN(input.checkedAt.getTime())
    ) {
      throw new InvalidOperationalSnapshotError();
    }

    return new OperationalSnapshot(
      input.eventId,
      input.eventStatus,
      input.confirmed,
      input.pending,
      input.checkIns,
      input.availableSeats,
      input.revenueCents,
      input.refunded,
      new Date(input.checkedAt),
    );
  }

  get checkedAt(): Date {
    return new Date(this._checkedAt);
  }
}

export class InvalidOperationalSnapshotError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Operational counters must be coherent non-negative integers');
  }
}
