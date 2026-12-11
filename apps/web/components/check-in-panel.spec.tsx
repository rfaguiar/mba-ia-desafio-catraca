// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { CheckInPanel } from '../app/organizer/events/[eventId]/check-in-panel';
import type { OperationalPanel } from '../lib/operational-panel-api';

const dashboard: OperationalPanel = {
  eventId: '00000000-0000-4000-8000-000000007001',
  eventStatus: 'published',
  confirmed: 2,
  pending: 1,
  checkIns: 1,
  availableSeats: 7,
  revenueCents: 22_000,
  refunded: 1,
  checkedAt: '2026-12-10T12:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('prevents duplicate submission and updates the panel once', async () => {
  const user = userEvent.setup();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => {
    await pending;
    return Response.json({
      message: 'Entrada liberada',
      dashboard: { ...dashboard, checkIns: 2 },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  render(
    <CheckInPanel
      eventId={dashboard.eventId}
      initialDashboard={dashboard}
    />,
  );

  await user.type(screen.getByLabelText('Código do ingresso'), 'F07UNUSED1');
  await user.click(
    screen.getByRole('button', { name: 'Realizar check-in' }),
  );
  const pendingButton = screen.getByRole('button', { name: 'Verificando…' });
  expect(pendingButton.getAttribute('disabled')).not.toBeNull();
  await user.click(pendingButton);
  expect(fetchMock).toHaveBeenCalledTimes(1);

  release();
  await screen.findByRole('status');
  expect(screen.getByRole('status').textContent).toBe('Entrada liberada');
  expect(
    screen.getByText('Check-ins').parentElement?.querySelector('dd')
      ?.textContent,
  ).toBe('2');
});

test('shows one decision message without changing counters', async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      Response.json(
        {
          error: 'ticket_not_confirmed',
          message: 'Ingresso não confirmado',
        },
        { status: 409 },
      ),
    ),
  );
  render(
    <CheckInPanel
      eventId={dashboard.eventId}
      initialDashboard={dashboard}
    />,
  );

  await user.type(screen.getByLabelText('Código do ingresso'), 'F07PEND001');
  await user.click(
    screen.getByRole('button', { name: 'Realizar check-in' }),
  );

  expect((await screen.findByRole('status')).textContent).toBe(
    'Ingresso não confirmado',
  );
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(
    screen.getByText('Check-ins').parentElement?.querySelector('dd')
      ?.textContent,
  ).toBe('1');
});

test('shows fallback feedback for BFF errors without a message', async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ error: 'backend_unavailable' }, { status: 502 }),
    ),
  );
  render(
    <CheckInPanel
      eventId={dashboard.eventId}
      initialDashboard={dashboard}
    />,
  );

  await user.type(screen.getByLabelText('Código do ingresso'), 'F07UNUSED1');
  await user.click(
    screen.getByRole('button', { name: 'Realizar check-in' }),
  );

  expect((await screen.findByRole('status')).textContent).toBe(
    'Não foi possível realizar o check-in',
  );
  expect(
    screen.getByText('Check-ins').parentElement?.querySelector('dd')
      ?.textContent,
  ).toBe('1');
});

test('synchronizes counters when the server refreshes the snapshot', () => {
  const view = render(
    <CheckInPanel
      eventId={dashboard.eventId}
      initialDashboard={dashboard}
    />,
  );

  view.rerender(
    <CheckInPanel
      eventId={dashboard.eventId}
      initialDashboard={{
        ...dashboard,
        availableSeats: 17,
        checkedAt: '2026-12-10T12:01:00.000Z',
      }}
    />,
  );

  expect(
    screen.getByText('Vagas disponíveis').parentElement?.querySelector('dd')
      ?.textContent,
  ).toBe('17');
});

test('replaces the operational form for a cancelled event', () => {
  render(
    <CheckInPanel
      eventId={dashboard.eventId}
      initialDashboard={{
        ...dashboard,
        eventStatus: 'cancelled',
        availableSeats: 0,
      }}
    />,
  );

  expect(screen.getByRole('alert').textContent).toBe('Evento cancelado');
  expect(screen.queryByLabelText('Código do ingresso')).toBeNull();
  expect(
    screen.getByText('Vagas disponíveis').parentElement?.querySelector('dd')
      ?.textContent,
  ).toBe('0');
});
