import { AppError } from '../../domain/_shared/errors.js';
import type { HttpResponse } from './types.js';

export function toHttpResponse(error: unknown): HttpResponse {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: { error: error.code },
    };
  }

  const status = httpStatus(error);
  if (status !== null) {
    return {
      status,
      body: { error: clientErrorCode(status) },
    };
  }

  return {
    status: 500,
    body: { error: 'internal_error' },
  };
}

function httpStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const statusCode = Reflect.get(error, 'statusCode');
  if (
    typeof statusCode !== 'number' ||
    !Number.isInteger(statusCode) ||
    statusCode < 400 ||
    statusCode >= 500
  ) {
    return null;
  }
  return statusCode;
}

function clientErrorCode(status: number): string {
  if (status === 413) return 'payload_too_large';
  if (status === 415) return 'unsupported_media_type';
  if (status === 400) return 'bad_request';
  return 'request_error';
}
