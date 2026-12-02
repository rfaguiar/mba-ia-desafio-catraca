import { describe, expect, test } from 'vitest';
import {
  DomainError,
  ConflictError,
  ForbiddenError,
  InvalidIdError,
  InternalAppError,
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
      code: 'invalid_id',
      status: 422,
    });
    expect(new UnauthenticatedError()).toMatchObject({
      code: 'unauthenticated',
      status: 401,
    });
    expect(new ForbiddenError()).toMatchObject({ code: 'forbidden', status: 403 });
    expect(new InternalAppError()).toMatchObject({ code: 'internal_error', status: 500 });
    const notFound = new ExampleNotFoundError('missing');
    const conflict = new ExampleConflictError('busy');
    expect(notFound).toBeInstanceOf(DomainError);
    expect(notFound).toMatchObject({ code: 'EXAMPLE_NOT_FOUND', status: 404 });
    expect(conflict).toBeInstanceOf(DomainError);
    expect(conflict).toMatchObject({ code: 'EXAMPLE_CONFLICT', status: 409 });
  });
});
