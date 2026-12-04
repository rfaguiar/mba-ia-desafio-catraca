import { ForbiddenError } from '../_shared/errors.js';
import { NotFoundError } from '../_shared/errors.js';

export class EventAccessDeniedError extends ForbiddenError {
  constructor() {
    super('Event access denied');
  }
}

export class AuthorizationResourceNotFoundError extends NotFoundError {
  readonly code = 'not_found';
  readonly status = 404;

  constructor() {
    super('Authorization resource not found');
  }
}
