import { AppError } from '../../../domain/_shared/errors.js';
import type { HttpRequest } from '../types.js';

export class InvalidOriginError extends AppError {
  readonly code = 'invalid_origin';
  readonly status = 403;

  constructor() {
    super('Origin is not allowed');
  }
}

export class SameOriginMiddleware {
  private readonly allowedOrigin: string;

  constructor(webBaseUrl: string) {
    this.allowedOrigin = new URL(webBaseUrl).origin;
  }

  assertAllowed(request: HttpRequest): void {
    const origin = request.headers['origin'];
    if (typeof origin !== 'string' || origin !== this.allowedOrigin) {
      throw new InvalidOriginError();
    }
  }
}
