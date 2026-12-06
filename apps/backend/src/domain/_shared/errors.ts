export abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly status: number;
  readonly details?: unknown;
  readonly publicDetails: Readonly<Record<string, string | number | boolean>>;

  constructor(
    message: string,
    details?: unknown,
    publicDetails: Readonly<Record<string, string | number | boolean>> = {},
  ) {
    super(message);
    this.name = this.constructor.name;
    this.details = details;
    this.publicDetails = Object.freeze({ ...publicDetails });
  }
}

export abstract class DomainError extends AppError {}

export abstract class NotFoundError extends DomainError {}

export abstract class ConflictError extends DomainError {}

export class UnauthenticatedError extends AppError {
  readonly code = 'unauthenticated';
  readonly status = 401;

  constructor(message = 'Authentication required') {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  readonly code = 'forbidden';
  readonly status = 403;

  constructor(message = 'Forbidden') {
    super(message);
  }
}

export class InvalidIdError extends DomainError {
  readonly code = 'invalid_id';
  readonly status = 422;

  constructor(value: string) {
    super(`Invalid id: "${value}"`);
  }
}

export class InternalAppError extends AppError {
  readonly code = 'internal_error';
  readonly status = 500;

  constructor(message = 'Internal application error') {
    super(message);
  }
}
