import { describe, expect, test } from 'vitest';
import { InvalidIdError } from '../_shared/errors.js';
import { EventId } from './event-id.vo.js';

describe('EventId', () => {
  test('generates and restores canonical UUIDs', () => {
    const generated = EventId.generate();
    const restored = EventId.from('123E4567-E89B-42D3-A456-426614174000');

    expect(generated.value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(restored.value).toBe('123e4567-e89b-42d3-a456-426614174000');
    expect(restored.equals(EventId.from(restored.value))).toBe(true);
  });

  test('rejects invalid values', () => {
    expect(() => EventId.from('event-inexistente')).toThrow(InvalidIdError);
  });
});
