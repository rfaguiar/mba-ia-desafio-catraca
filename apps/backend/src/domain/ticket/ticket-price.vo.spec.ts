import { describe, expect, test } from 'vitest';
import { InvalidTicketPriceError } from './errors.js';
import { TicketPrice } from './ticket-price.vo.js';

describe('TicketPrice', () => {
  test.each([1, 10000, 2_147_483_647])('accepts %d cents', (value) => {
    const price = TicketPrice.create(value);

    expect(price.value).toBe(value);
    expect(price.equals(TicketPrice.create(value))).toBe(true);
  });

  test.each([0, -1, 1.5, Number.NaN, 2_147_483_648])(
    'rejects invalid cents %s',
    (value) => {
      expect(() => TicketPrice.create(value)).toThrow(InvalidTicketPriceError);
    },
  );
});
