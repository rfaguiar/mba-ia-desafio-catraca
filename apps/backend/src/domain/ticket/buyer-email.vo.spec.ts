import { describe, expect, test } from 'vitest';
import { BuyerEmail } from './buyer-email.vo.js';
import { InvalidBuyerEmailError } from './errors.js';

describe('BuyerEmail', () => {
  test('normalizes and compares a valid partner contact', () => {
    const email = BuyerEmail.create('  CARGA@EXAMPLE.COM ');

    expect(email.value).toBe('carga@example.com');
    expect(email.equals(BuyerEmail.create('carga@example.com'))).toBe(true);
  });

  test.each(['', 'invalid', `${'a'.repeat(64)}@${'b'.repeat(260)}.com`])(
    'rejects invalid email %j',
    (value) => {
      expect(() => BuyerEmail.create(value)).toThrow(InvalidBuyerEmailError);
    },
  );
});
