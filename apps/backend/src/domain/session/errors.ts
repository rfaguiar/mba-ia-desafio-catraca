import { DomainError, UnauthenticatedError } from '../_shared/errors.js';

export class InvalidSessionExpirationError extends DomainError {
  readonly code = 'invalid_session_expiration';
  readonly status = 422;

  constructor() {
    super('Session expiration must follow its creation');
  }
}

export class InvalidSessionTokenHashError extends DomainError {
  readonly code = 'invalid_session_token_hash';
  readonly status = 422;

  constructor() {
    super('Session token hash must be a lowercase SHA-256 digest');
  }
}

export class SessionNotFoundError extends UnauthenticatedError {
  constructor() {
    super('Session not found');
  }
}

export class SessionExpiredError extends UnauthenticatedError {
  constructor() {
    super('Session expired');
  }
}

export class SessionRevokedError extends UnauthenticatedError {
  constructor() {
    super('Session revoked');
  }
}
