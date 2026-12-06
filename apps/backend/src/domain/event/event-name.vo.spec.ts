import { describe, expect, test } from 'vitest';
import { InvalidEventNameError } from './errors.js';
import { EventName } from './event-name.vo.js';

describe('EventName', () => {
  test('trims a valid name', () => {
    expect(EventName.create('  Jazz no Porão  ').value).toBe('Jazz no Porão');
  });

  test.each([
    { value: 'A', valid: false },
    { value: 'AB', valid: true },
    { value: '💥'.repeat(120), valid: true },
    { value: '💥'.repeat(121), valid: false },
  ])('enforces Unicode boundaries for $value', ({ value, valid }) => {
    if (valid) {
      expect(EventName.create(value).value).toBe(value);
      return;
    }

    expect(() => EventName.create(value)).toThrow(InvalidEventNameError);
  });
});
