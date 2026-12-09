import { describe, expect, test } from 'vitest';
import { presentTicketStatus } from './ticket-presenter.js';

describe('ticket presenter', () => {
  test.each([
    ['pending', 'Pendente'],
    ['confirmed', 'Confirmado'],
    ['declined', 'Recusado'],
    ['cancelled', 'Cancelado'],
    ['refunded', 'Estornado'],
  ])('maps %s to the canonical Portuguese label', (status, expected) => {
    expect(presentTicketStatus(status)).toBe(expected);
  });

  test('keeps an unknown persisted value stable', () => {
    expect(presentTicketStatus('review_required')).toBe('review_required');
  });
});
