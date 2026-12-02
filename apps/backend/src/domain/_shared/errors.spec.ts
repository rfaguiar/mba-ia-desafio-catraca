import { describe, expect, test } from 'vitest';
import {
  DomainError,
  ConflictError,
  ForbiddenError,
  InvalidIdError,
  NotFoundError,
  UnauthenticatedError,
} from './errors.js';

class ExampleNotFoundError extends NotFoundError {
  readonly code = 'EXAMPLE_NOT_FOUND';
  readonly status = 404;
}

class ExampleConflictError extends ConflictError {
  readonly code = 'EXAMPLE_CONFLICT';
  readonly status = 409;
}

describe('application errors', () => {
  test('preserves public semantics and structured metadata', () => {
    const invalidId = new InvalidIdError('invalid');

    expect(invalidId).toBeInstanceOf(DomainError);
    expect(invalidId).toMatchObject({
      name: 'InvalidIdError',
      code: 'INVALID_ID',
      status: 422,
    });
    expect(new UnauthenticatedError()).toMatchObject({
      code: 'UNAUTHENTICATED',
      status: 401,
    });
    expect(new ForbiddenError()).toMatchObject({ code: 'FORBIDDEN', status: 403 });
    expect(new ExampleNotFoundError('missing')).toMatchObject({ status: 404 });
    expect(new ExampleConflictError('busy')).toMatchObject({ status: 409 });
  });
});
