import { describe, expect, test } from 'vitest';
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
});
