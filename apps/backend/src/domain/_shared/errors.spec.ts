import { describe, expect, test } from 'vitest';
import { InternalAppError, NotFoundError, UnauthenticatedError } from './errors.js';

describe('application errors', () => {
  test('provide stable public codes without exposing implementation details', () => {
    expect(new NotFoundError()).toMatchObject({ code: 'not_found', status: 404 });
    expect(new UnauthenticatedError()).toMatchObject({ code: 'unauthorized', status: 401 });
    expect(new InternalAppError()).toMatchObject({ code: 'internal_error', status: 500 });
  });
});
