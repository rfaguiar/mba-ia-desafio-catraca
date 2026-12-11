import { AppError } from '../../domain/_shared/errors.js';
import { ZodError } from 'zod';
import type { HttpResponse } from './types.js';

type HttpErrorContext = Readonly<{
  method?: string;
  path?: string;
}>;

const decisionErrorCodes = new Set([
  'ticket_invalid_for_event',
  'event_cancelled',
  'ticket_not_confirmed',
  'ticket_already_used',
]);

export function toHttpResponse(
  error: unknown,
  context: HttpErrorContext = {},
): HttpResponse {
  if (requiresStableInvalidRequest(error, context)) {
    return {
      status: 422,
      body: { error: 'invalid_request' },
    };
  }

  if (error instanceof AppError) {
    return {
      status: error.status,
      body: appErrorBody(error),
    };
  }

  function appErrorBody(
    error: AppError,
  ): Record<string, string | number> {
    if (
      error.code === 'capacity_below_occupied' &&
      error.details &&
      typeof error.details === 'object'
    ) {
      const minCapacity = Reflect.get(error.details, 'minCapacity');
      if (typeof minCapacity === 'number') {
        return { error: error.code, minCapacity };
      }
    }
    if (decisionErrorCodes.has(error.code)) {
      return { error: error.code, message: error.message };
    }
    return { error: error.code };
  }

  if (error instanceof ZodError) {
    return {
      status: 422,
      body: {
        error: 'invalid_request',
        fields: validationFields(error),
      },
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

function validationFields(error: ZodError): Record<string, string> {
  return Object.fromEntries(
    error.issues.map((issue) => [
      issue.path.length > 0 ? issue.path.join('.') : '_form',
      issue.code === 'unrecognized_keys'
        ? 'Unrecognized fields'
        : issue.message,
    ]),
  );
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

function requiresStableInvalidRequest(
  error: unknown,
  context: HttpErrorContext,
): boolean {
  if (context.method !== 'POST') return false;
  const path = context.path ?? '';
  if (!error || typeof error !== 'object') return false;
  const code = Reflect.get(error, 'code');
  const cancellationRoute =
    /^\/api\/organizer\/events\/[^/]+\/cancel(?:\?|$)/u.test(path);
  if (cancellationRoute) {
    return (
      code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
      code === 'FST_ERR_CTP_EMPTY_JSON_BODY'
    );
  }
  const partnerPurchaseRoute =
    /^\/api\/partner\/events\/[^/]+\/purchases(?:\?|$)/u.test(path);
  return partnerPurchaseRoute && (
    code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
    code === 'FST_ERR_CTP_EMPTY_JSON_BODY' ||
    code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE'
  );
}
