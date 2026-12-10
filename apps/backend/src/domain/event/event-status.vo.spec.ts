import { describe, expect, test } from 'vitest';
import { EventStatus } from './event-status.vo.js';
import {
  EventNotOperableError,
  InvalidEventStatusError,
} from './errors.js';

describe('EventStatus', () => {
  test('starts as draft and publishes exactly once', () => {
    const draft = EventStatus.draft();
    const published = draft.publish();

    expect(draft.value).toBe('draft');
    expect(published.value).toBe('published');
    expect(() => published.publish()).toThrow(EventNotOperableError);
  });

  test('does not publish a cancelled event', () => {
    const cancelled = EventStatus.create('cancelled');

    expect(() => cancelled.publish()).toThrow(EventNotOperableError);
  });

  test('only cancels a published event', () => {
    const published = EventStatus.create('published');
    const cancelled = published.cancel();

    expect(cancelled.value).toBe('cancelled');
    expect(() => EventStatus.draft().cancel()).toThrow(
      EventNotOperableError,
    );
    expect(() => cancelled.cancel()).toThrow(EventNotOperableError);
  });

  test('rejects unknown states', () => {
    expect(() => EventStatus.create('archived')).toThrow(
      InvalidEventStatusError,
    );
  });
});
