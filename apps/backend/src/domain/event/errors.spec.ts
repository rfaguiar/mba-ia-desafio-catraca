import { describe, expect, test } from 'vitest';
import {
  EventStartNotInFutureError,
  InvalidEventCapacityError,
  InvalidEventPriceError,
} from './errors.js';

describe('event errors', () => {
  test('exposes the stable start-time failure', () => {
    expect(new EventStartNotInFutureError()).toMatchObject({
      code: 'event_start_not_in_future',
      status: 422,
    });
  });

  test('explains the maximum persistible capacity', () => {
    expect(new InvalidEventCapacityError().message).toBe(
      'Event capacity must be a positive integer up to 2147483647',
    );
  });

  test('explains the maximum persistible price in cents', () => {
    expect(new InvalidEventPriceError().message).toBe(
      'Event price must be a positive integer up to 2147483647 cents',
    );
  });
});
