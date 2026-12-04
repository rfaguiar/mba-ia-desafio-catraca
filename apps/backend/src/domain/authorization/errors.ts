import { ForbiddenError } from '../_shared/errors.js';

export class EventAccessDeniedError extends ForbiddenError {
  constructor() {
    super('Event access denied');
  }
}
