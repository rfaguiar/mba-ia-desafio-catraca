import { describe, expect, test } from 'vitest';
import { EventOperabilityPolicy } from './event-operability.policy.js';

describe('EventOperabilityPolicy', () => {
  test.each([
    ['edit', 'canEdit'],
    ['publish', 'canPublish'],
    ['sale', 'canSell'],
    ['check-in', 'canCheckIn'],
  ] as const)('blocks %s when the event is cancelled', (_operation, rule) => {
    expect(EventOperabilityPolicy[rule]('cancelled')).toBe(false);
  });

  test('preserves ticket belonging before cancellation classification', () => {
    expect(EventOperabilityPolicy.classifyCheckIn({
      belongsToEvent: false,
      eventStatus: 'cancelled',
      ticketStatus: 'confirmed',
      checkedIn: false,
    })).toBe('invalid');
    expect(EventOperabilityPolicy.classifyCheckIn({
      belongsToEvent: true,
      eventStatus: 'cancelled',
      ticketStatus: 'confirmed',
      checkedIn: false,
    })).toBe('cancelled');
  });
});
