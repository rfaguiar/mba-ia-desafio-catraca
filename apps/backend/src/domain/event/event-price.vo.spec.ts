import { describe, expect, test } from 'vitest';
import { EventPrice } from './event-price.vo.js';
import { InvalidEventPriceError } from './errors.js';

describe('EventPrice', () => {
  test.each([1, 10000, 999999])(
    'accepts positive integer price %i cents',
    (value) => {
      expect(EventPrice.create(value).value).toBe(value);
    },
  );

  test.each([0, -1, 1.5, Number.NaN, 2_147_483_648])(
    'rejects invalid price %s',
    (value) => {
      expect(() => EventPrice.create(value)).toThrow(InvalidEventPriceError);
    },
  );
});
