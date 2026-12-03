import { ConflictError, DomainError } from '../_shared/errors.js';

export class InvalidNameError extends DomainError {
  readonly code = 'invalid_name';
  readonly status = 422;

  constructor() {
    super('Name must contain between 2 and 120 characters');
  }
}

export class InvalidEmailError extends DomainError {
  readonly code = 'invalid_email';
  readonly status = 422;

  constructor(value: string) {
    super(`Invalid email: "${value}"`);
  }
}

export class InvalidPasswordError extends DomainError {
  readonly code = 'invalid_password';
  readonly status = 422;

  constructor() {
    super('Password must contain between 8 and 128 characters');
  }
}

export class InvalidRoleError extends DomainError {
  readonly code = 'invalid_role';
  readonly status = 422;

  constructor(value: string) {
    super(`Invalid role: "${value}"`);
  }
}

export class EmailAlreadyTakenError extends ConflictError {
  readonly code = 'email_taken';
  readonly status = 409;

  constructor() {
    super('Email already taken');
  }
}

export class InvalidRegistrationInputError extends DomainError {
  readonly code = 'invalid_request';
  readonly status = 422;

  constructor(field: string) {
    super('Invalid registration input', { fields: { [field]: ['unexpected'] } });
  }
}
