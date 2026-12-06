import { describe, expect, test } from 'vitest';
import {
  EventStartNotInFutureError,
  InvalidEventCapacityError,
  InvalidEventPriceError,
} from './errors.js';

describe('event errors', () => {
  test('exposes stable event validation failures', () => {
    expect(new EventStartNotInFutureError()).toMatchObject({
      code: 'event_start_not_in_future',
      status: 422,
    });
    expect(new InvalidEventCapacityError().message).toBe(
      'Event capacity must be a positive integer up to 2147483647',
    );
    expect(new InvalidEventPriceError().message).toBe(
      'Event price must be a positive integer up to 2147483647 cents',
    );
  });
});
