import { DomainError } from '../_shared/errors.js';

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
