import { z } from 'zod';
import { describe, expect, test } from 'vitest';
import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import {
  EmailAlreadyTakenError,
  InvalidCredentialsError,
} from '../../domain/identity/errors.js';
import {
  PartnerEventNotAvailableError,
  PartnerSoldOutError,
  PartnerTicketNotFoundError,
  PartnerUnauthorizedError,
} from '../../domain/partner/errors.js';
import { InvalidOriginError } from './middleware/same-origin.js';
import { toHttpResponse } from './error-handler.js';

describe('toHttpResponse', () => {
  test.each([
    [400, 'bad_request'],
    [413, 'payload_too_large'],
    [415, 'unsupported_media_type'],
    [422, 'request_error'],
  ])('preserves Fastify status %s with sanitized body', (statusCode, error) => {
    const nativeError = Object.assign(new Error('unsafe parser detail'), {
      statusCode,
      code: 'FST_ERR_TEST',
    });

    expect(toHttpResponse(nativeError)).toEqual({
      status: statusCode,
      body: { error },
    });
  });

  test('keeps unexpected failures internal', () => {
    expect(toHttpResponse(new Error('database URL and token leaked'))).toEqual({
      status: 500,
      body: { error: 'internal_error' },
    });
  });

  test.each([
    [400, 'FST_ERR_CTP_INVALID_JSON_BODY'],
    [400, 'FST_ERR_CTP_EMPTY_JSON_BODY'],
    [415, 'FST_ERR_CTP_INVALID_MEDIA_TYPE'],
  ])(
    'normalizes partner purchase parser error %s to invalid_request',
    (statusCode, code) => {
      const error = Object.assign(new Error('unsafe parser detail'), {
        statusCode,
        code,
      });

      expect(toHttpResponse(error, {
        method: 'POST',
        path: '/api/partner/events/missing-event-id/purchases',
      })).toEqual({
        status: 422,
        body: { error: 'invalid_request' },
      });
    },
  );

  test('preserves non-parser client errors on the partner purchase path', () => {
    const error = Object.assign(new Error('unsafe application detail'), {
      statusCode: 400,
      code: 'APP_VALIDATION_ERROR',
    });

    expect(toHttpResponse(error, {
      method: 'POST',
      path: '/api/partner/events/missing-event-id/purchases',
    })).toEqual({
      status: 400,
      body: { error: 'bad_request' },
    });
  });

  test.each([
    [new EmailAlreadyTakenError(), 409, 'email_taken'],
    [new InvalidCredentialsError(), 401, 'invalid_credentials'],
    [new UnauthenticatedError(), 401, 'unauthenticated'],
    [new InvalidOriginError(), 403, 'invalid_origin'],
    [new ForbiddenError(), 403, 'forbidden'],
  ])(
    'returns the stable public error for $0',
    (error, status, code) => {
      expect(toHttpResponse(error)).toEqual({
        status,
        body: { error: code },
      });
      expect(JSON.stringify(toHttpResponse(error))).not.toContain(
        error.message,
      );
    },
  );

  test('maps Zod issues to invalid_request with field details', () => {
    const schema = z.object({
      email: z.email(),
      password: z.string().min(8),
    });

    const parsed = schema.safeParse({
      email: 'not-an-email',
      password: 'short',
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) throw new Error('Expected invalid input');

    expect(toHttpResponse(parsed.error)).toEqual({
      status: 422,
      body: {
        error: 'invalid_request',
        fields: {
          email: expect.any(String),
          password: expect.any(String),
        },
      },
    });
  });

  test.each([
    [new PartnerUnauthorizedError(), 401, 'unauthorized'],
    [new PartnerEventNotAvailableError(), 404, 'event_not_available'],
    [new PartnerSoldOutError(), 409, 'sold_out'],
    [new PartnerTicketNotFoundError(), 404, 'ticket_not_found'],
  ])(
    'maps partner errors to the exact public body',
    (error, status, code) => {
      const response = toHttpResponse(error);
      expect(response).toEqual({ status, body: { error: code } });
      expect(JSON.stringify(response)).not.toContain(error.message);
    },
  );

  test('does not echo unrecognized payload keys in validation errors', () => {
    const schema = z.object({ name: z.string() }).strict();
    const parsed = schema.safeParse({
      name: 'Ana',
      secretPayloadField: 'attacker-controlled-value',
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) throw new Error('Expected invalid input');

    const serialized = JSON.stringify(toHttpResponse(parsed.error));
    expect(serialized).toContain('invalid_request');
    expect(serialized).toContain('_form');
    expect(serialized).not.toContain('secretPayloadField');
    expect(serialized).not.toContain('attacker-controlled-value');
  });

  test('does not expose stack, token or persistence details', () => {
    const unexpected = Object.assign(
      new Error('SQL failed with token abc and password secret'),
      { details: { token: 'abc', password: 'secret' } },
    );

    const response = toHttpResponse(unexpected);
    expect(response).toEqual({
      status: 500,
      body: { error: 'internal_error' },
    });
    const serialized = JSON.stringify(response);
    expect(serialized).not.toContain('abc');
    expect(serialized).not.toContain('password');
    expect(serialized).not.toContain('details');
    expect(serialized).not.toContain('stack');
    expect(serialized).not.toContain('SQL');
  });
});
