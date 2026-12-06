import { describe, expect, test } from 'vitest';
import { EventLocation } from './event-location.vo.js';
import { InvalidEventLocationError } from './errors.js';

describe('EventLocation', () => {
  test('trims a valid location', () => {
    expect(EventLocation.create('  Rua das Artes, 100  ').value).toBe(
      'Rua das Artes, 100',
    );
  });

  test.each([
    { value: 'A', valid: false },
    { value: 'AB', valid: true },
    { value: '💥'.repeat(300), valid: true },
    { value: '💥'.repeat(301), valid: false },
  ])('enforces Unicode boundaries for $value', ({ value, valid }) => {
    if (valid) {
      expect(EventLocation.create(value).value).toBe(value);
      return;
    }

    expect(() => EventLocation.create(value)).toThrow(
      InvalidEventLocationError,
    );
  });
});
