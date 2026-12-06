import { describe, expect, test } from 'vitest';
import { EventCapacity } from './event-capacity.vo.js';
import {
  CapacityBelowOccupiedError,
  InvalidEventCapacityError,
} from './errors.js';

describe('EventCapacity', () => {
  test.each([1, 10, 1000])('accepts positive integer capacity %i', (value) => {
    expect(EventCapacity.create(value).value).toBe(value);
  });

  test.each([0, -1, 1.5, Number.NaN, 2_147_483_648])(
    'rejects invalid capacity %s',
    (value) => {
      expect(() => EventCapacity.create(value)).toThrow(
        InvalidEventCapacityError,
      );
    },
  );

  test('rejects capacity below occupied seats with the minimum', () => {
    try {
      EventCapacity.create(2, 3);
      throw new Error('Expected capacity conflict');
    } catch (error) {
      expect(error).toBeInstanceOf(CapacityBelowOccupiedError);
      expect(error).toMatchObject({
        code: 'capacity_below_occupied',
        status: 409,
        details: { minCapacity: 3 },
      });
    }
  });
});
