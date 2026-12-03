import { AppError } from '../../domain/_shared/errors.js';
import type { HttpResponse } from './types.js';

export function toHttpResponse(error: unknown): HttpResponse {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: { error: error.code },
    };
  }

  return {
    status: 500,
    body: { error: 'internal_error' },
  };
}
