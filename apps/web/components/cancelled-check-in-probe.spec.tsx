// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { CancelledCheckInProbe } from '../app/organizer/events/[eventId]/cancelled-check-in-probe';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('renders the exact cancelled check-in message', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(
    JSON.stringify({ message: 'Evento cancelado' }),
    { status: 409, headers: { 'content-type': 'application/json' } },
  )));
  render(<CancelledCheckInProbe eventId="event-id" />);

  fireEvent.change(screen.getByLabelText('Código do ingresso'), {
    target: { value: 'F08-CANCELLED-EVENT' },
  });
  fireEvent.click(screen.getByRole('button', {
    name: 'Verificar check-in',
  }));

  await waitFor(() => {
    expect(screen.getByRole('alert').textContent).toBe('Evento cancelado');
  });
});
