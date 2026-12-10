import {
  ConflictError,
  DomainError,
  NotFoundError,
} from '../_shared/errors.js';

export class InvalidCardError extends DomainError {
  readonly code = 'invalid_card';
  readonly status = 422;

  constructor() {
    super('Card number must contain exactly 16 ASCII digits');
  }
}

export class InvalidTicketCodeError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Ticket code must contain exactly 10 letters or digits');
  }
}

export class InvalidTicketStatusError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor(value: string) {
    super(`Invalid ticket status: "${value}"`);
  }
}

export class InvalidSaleChannelError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor(value: string) {
    super(`Invalid sale channel: "${value}"`);
  }
}

export class InvalidBuyerEmailError extends DomainError {
  readonly code = 'invalid_buyer_email';
  readonly status = 422;

  constructor() {
    super('Buyer email must be a valid email address up to 320 characters');
  }
}

export class InvalidTicketIdentityError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Ticket identity does not match its sale channel');
  }
}

export class InvalidTicketPriceError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Ticket price must be a positive integer up to 2147483647 cents');
  }
}

export class EventNotAvailableError extends NotFoundError {
  readonly code = 'event_not_available';
  readonly status = 404;

  constructor() {
    super('Event is not available for purchase');
  }
}

export class SoldOutError extends ConflictError {
  readonly code = 'sold_out';
  readonly status = 409;

  constructor() {
    super('Event is sold out');
  }
}

export class ReservationConflictError extends DomainError {
  readonly code = 'reservation_conflict';
  readonly status = 500;

  constructor() {
    super('Reservation state could not be reconciled');
  }
}

export class TicketNotFoundError extends NotFoundError {
  readonly code = 'not_found';
  readonly status = 404;

  constructor() {
    super('Ticket not found');
  }
}

export class TicketNotOperableError extends ConflictError {
  readonly code = 'ticket_not_operable';
  readonly status = 409;

  constructor() {
    super('Ticket is not in an operable state');
  }
}
