export abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly status: number;
}

export class NotFoundError extends AppError {
  readonly code = 'not_found';
  readonly status = 404;

  constructor() {
    super('Resource not found');
  }
}

export class UnauthenticatedError extends AppError {
  readonly code = 'unauthorized';
  readonly status = 401;

  constructor() {
    super('Authentication required');
  }
}

export class InternalAppError extends AppError {
  readonly code = 'internal_error';
  readonly status = 500;

  constructor() {
    super('Internal application error');
  }
}
