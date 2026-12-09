import {
  AppError,
  ConflictError,
  DomainError,
  NotFoundError,
} from '../_shared/errors.js';

export class PartnerUnauthorizedError extends AppError {
  readonly code = 'unauthorized';
  readonly status = 401;

  constructor() {
    super('Partner API authentication failed');
  }
}

export class PartnerInvalidRequestError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor() {
    super('Partner API request is invalid');
  }
}

export class PartnerEventNotAvailableError extends NotFoundError {
  readonly code = 'event_not_available';
  readonly status = 404;

  constructor() {
    super('Event is not available for partner purchase');
  }
}

export class PartnerSoldOutError extends ConflictError {
  readonly code = 'sold_out';
  readonly status = 409;

  constructor() {
    super('Event is sold out');
  }
}

export class PartnerTicketNotFoundError extends NotFoundError {
  readonly code = 'ticket_not_found';
  readonly status = 404;

  constructor() {
    super('Ticket was not found');
  }
}
