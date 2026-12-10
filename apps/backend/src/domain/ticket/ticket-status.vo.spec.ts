import { describe, expect, test } from 'vitest';
import { InvalidTicketStatusError } from './errors.js';
import { TicketStatus } from './ticket-status.vo.js';

describe('TicketStatus', () => {
  test.each([
    'pending',
    'confirmed',
    'declined',
    'cancelled',
    'refunded',
  ])('accepts %s', (value) => {
    expect(TicketStatus.create(value).value).toBe(value);
  });

  test('creates and compares the initial pending state', () => {
    expect(TicketStatus.pending().equals(TicketStatus.create('pending'))).toBe(
      true,
    );
  });

  test('cancels pending and refunds confirmed without reopening terminals', () => {
    expect(TicketStatus.pending().cancel().value).toBe('cancelled');
    expect(TicketStatus.confirmed().refund().value).toBe('refunded');

    for (const terminal of [
      TicketStatus.create('cancelled'),
      TicketStatus.create('refunded'),
    ]) {
      expect(() => terminal.cancel()).toThrow();
      expect(() => terminal.refund()).toThrow();
      expect(() => terminal.confirm()).toThrow();
      expect(() => terminal.decline()).toThrow();
    }
  });

  test('rejects an unknown state', () => {
    expect(() => TicketStatus.create('unknown')).toThrow(
      InvalidTicketStatusError,
    );
  });
});
