export abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly status: number;
  readonly details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.details = details;
  }
}

export abstract class DomainError extends AppError {}

export abstract class NotFoundError extends AppError {}

export abstract class ConflictError extends AppError {}

export class UnauthenticatedError extends AppError {
  readonly code = 'UNAUTHENTICATED';
  readonly status = 401;

  constructor(message = 'Authentication required') {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  readonly code = 'FORBIDDEN';
  readonly status = 403;

  constructor(message = 'Forbidden') {
    super(message);
  }
}

export class InvalidIdError extends DomainError {
  readonly code = 'INVALID_ID';
  readonly status = 422;

  constructor(value: string) {
    super(`Invalid id: "${value}"`);
  }
}
