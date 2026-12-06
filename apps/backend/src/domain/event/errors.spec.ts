import { describe, expect, test } from 'vitest';
import { EventStartNotInFutureError } from './errors.js';

describe('event errors', () => {
  test('exposes the stable start-time failure', () => {
    expect(new EventStartNotInFutureError()).toMatchObject({
      code: 'event_start_not_in_future',
      status: 422,
    });
  });
});
