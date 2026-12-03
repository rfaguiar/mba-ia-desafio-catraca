import { AppError } from '../_shared/errors.js';

export class InvalidFoundationConsumerError extends AppError {
  readonly code = 'invalid_consumer';
  readonly status = 400;

  constructor() {
    super('Invalid foundation consumer');
  }
}
