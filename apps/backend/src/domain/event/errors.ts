import {
  ConflictError,
  DomainError,
  NotFoundError,
} from '../_shared/errors.js';

export class InvalidEventNameError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Event name must contain between 2 and 120 characters');
  }
}

export class InvalidEventLocationError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Event location must contain between 2 and 300 characters');
  }
}

export class InvalidEventCapacityError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Event capacity must be a positive integer up to 2147483647');
  }
}

export class InvalidEventPriceError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Event price must be a positive integer up to 2147483647 cents');
  }
}

export class InvalidEventStatusError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor(value: string) {
    super(`Invalid event status: "${value}"`);
  }
}

export class EventStartNotInFutureError extends DomainError {
  readonly code = 'event_start_not_in_future';
  readonly status = 422;

  constructor() {
    super('Event start must be in the future');
  }
}

export class CapacityBelowOccupiedError extends ConflictError {
  readonly code = 'capacity_below_occupied';
  readonly status = 409;

  constructor(minCapacity: number) {
    super('Event capacity cannot be below occupied seats', { minCapacity });
  }
}

export class EventNotOperableError extends ConflictError {
  readonly code = 'event_not_operable';
  readonly status = 409;

  constructor() {
    super('Event is not in an operable state');
  }
}

export class EventNotFoundError extends NotFoundError {
  readonly code = 'not_found';
  readonly status = 404;

  constructor() {
    super('Event not found');
  }
}

export class InvalidEventCancellationError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Event cancellation must contain valid counts and instant');
  }
}

export class InvalidEventCancellationConfirmationError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Event cancellation requires explicit confirmation');
  }
}
