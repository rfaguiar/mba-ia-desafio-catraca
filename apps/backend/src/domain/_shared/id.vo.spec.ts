import { describe, expect, test } from 'vitest';
import { Id } from './id.vo.js';
import { InvalidIdError } from './errors.js';

class UserId extends Id {
  static override generate(): UserId {
    return new UserId(super.generate().value);
  }

  static override from(value: string): UserId {
    return new UserId(super.from(value).value);
  }
}

class EventId extends Id {
  static override from(value: string): EventId {
    return new EventId(super.from(value).value);
  }
}

describe('Id', () => {
  test('generates an opaque UUID', () => {
    expect(UserId.generate().value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  test('validates persisted IDs and distinguishes typed IDs', () => {
    const value = '123e4567-e89b-12d3-a456-426614174000';

    expect(UserId.from(value).equals(EventId.from(value))).toBe(false);
    expect(() => Id.from('not-a-uuid')).toThrow(InvalidIdError);
  });

  test('normalizes UUID casing before equality checks', () => {
    const value = '123e4567-e89b-12d3-a456-426614174000';

    expect(UserId.from(value.toUpperCase()).value).toBe(value);
    expect(UserId.from(value).equals(UserId.from(value.toUpperCase()))).toBe(true);
  });
});
