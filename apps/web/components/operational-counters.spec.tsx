// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { OperationalCounters } from '../app/organizer/events/[eventId]/operational-counters';

test('renders every operational category independently', () => {
  render(
    <OperationalCounters
      dashboard={{
        eventId: '00000000-0000-4000-8000-000000007001',
        eventStatus: 'published',
        confirmed: 2,
        pending: 1,
        checkIns: 1,
        availableSeats: 7,
        revenueCents: 22_000,
        refunded: 1,
        checkedAt: '2026-12-10T12:00:00.000Z',
      }}
    />,
  );

  const panel = screen.getByRole('region', {
    name: 'Painel operacional',
  });
  expect(within(panel).getByText('Confirmados')).not.toBeNull();
  expect(within(panel).getByText('Pendentes')).not.toBeNull();
  expect(within(panel).getByText('Check-ins')).not.toBeNull();
  expect(within(panel).getByText('Vagas disponíveis')).not.toBeNull();
  expect(within(panel).getByText('Receita (centavos)')).not.toBeNull();
  expect(within(panel).getByText('Estornados')).not.toBeNull();
  expect(within(panel).getByText('22000')).not.toBeNull();
});
