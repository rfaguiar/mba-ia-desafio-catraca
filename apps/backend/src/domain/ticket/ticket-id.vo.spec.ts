import { describe, expect, test } from 'vitest';
import { InvalidIdError } from '../_shared/errors.js';
import { TicketId } from './ticket-id.vo.js';

describe('TicketId', () => {
  test('generates, restores and compares UUIDs', () => {
    const id = TicketId.generate();
    const restored = TicketId.from(id.value.toUpperCase());

    expect(id.equals(restored)).toBe(true);
    expect(id.value).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('rejects an invalid id', () => {
    expect(() => TicketId.from('not-a-ticket-id')).toThrow(InvalidIdError);
  });
});
