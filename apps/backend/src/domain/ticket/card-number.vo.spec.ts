import { describe, expect, test } from 'vitest';
import { CardNumber } from './card-number.vo.js';
import { InvalidCardError } from './errors.js';

describe('CardNumber', () => {
  test('exposes only the final four digits of a valid card', () => {
    const card = CardNumber.create('0000000000000001');

    expect(card.suffix).toBe('0001');
    expect(card).toHaveProperty('suffix', '0001');
    expect(card).not.toHaveProperty('value');
    expect(Object.values(card)).not.toContain('0000000000000001');
  });

  test.each([
    '400000000000001',
    '40000000000000001',
    '4000 0000 0000 0001',
    '4000-0000-0000-0001',
    '４００００００００００００００１',
  ])('rejects a card outside the exact ASCII format: %j', (value) => {
    expect(() => CardNumber.create(value)).toThrow(InvalidCardError);

    try {
      CardNumber.create(value);
    } catch (error) {
      expect(JSON.stringify(error)).not.toContain(value);
      expect(String(error)).not.toContain(value);
    }
  });

  test('compares cards without publishing the full number', () => {
    const card = CardNumber.create('4000000000000001');

    expect(card.equals(CardNumber.create('4000000000000001'))).toBe(true);
    expect(card.equals(CardNumber.create('4000000000000002'))).toBe(false);
  });

  test('cannot be serialized', () => {
    const card = CardNumber.create('4000000000000001');

    expect(() => JSON.stringify(card)).toThrow(
      'Card number cannot be serialized.',
    );
  });
});
