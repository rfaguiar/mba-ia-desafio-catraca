// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { CancelledEventSummary } from '../app/organizer/events/[eventId]/cancelled-event-summary';

afterEach(cleanup);

describe('cancelled event summary', () => {
  test('shows terminal availability, revenue and refunded count', () => {
    render(<CancelledEventSummary event={{ refundedCount: 2 }} />);

    expect(screen.getByRole('heading', { name: 'Evento cancelado' }))
      .toBeTruthy();
    expect(summaryValue('Vagas disponíveis')).toBe('0');
    expect(summaryValue('Receita')).toBe('R$ 0,00');
    expect(summaryValue('Ingressos estornados')).toBe('2');
  });

  test('defensively renders a zero refund count when absent', () => {
    render(<CancelledEventSummary event={{}} />);

    expect(summaryValue('Ingressos estornados')).toBe('0');
  });
});

function summaryValue(label: string): string | null {
  const term = screen.getByText(label);
  return term.parentElement?.querySelector('dd')?.textContent ?? null;
}
