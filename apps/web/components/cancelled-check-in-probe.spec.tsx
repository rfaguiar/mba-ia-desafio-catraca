// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { CancelledCheckInProbe } from '../app/organizer/events/[eventId]/cancelled-check-in-probe';
import { CancelledCheckInProbeIfAvailable } from '../app/organizer/events/[eventId]/cancelled-check-in-probe-if-available';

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

  fireEvent.change(screen.getByLabelText('Código para teste de check-in F08'), {
    target: { value: 'F08-CANCELLED-EVENT' },
  });
  fireEvent.click(screen.getByRole('button', {
    name: 'Verificar check-in',
  }));

  await waitFor(() => {
    expect(screen.getByRole('alert').textContent).toBe('Evento cancelado');
  });
});

test('does not render when the preparation probe is unavailable', () => {
  vi.stubEnv('F08_PREPARATION_PROBES_ENABLED', 'false');
  render(<CancelledCheckInProbeIfAvailable eventId="event-id" />);

  expect(screen.queryByRole('form', { name: 'Teste de check-in' })).toBeNull();
  expect(screen.queryByRole('button', {
    name: 'Verificar check-in',
  })).toBeNull();
});

test('shows visible feedback and reenables the form after a failure',
  async () => {
    let rejectSecondRequest!: (reason: unknown) => void;
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(
        JSON.stringify({ message: 'Evento cancelado' }),
        { status: 409, headers: { 'content-type': 'application/json' } },
      ))
      .mockImplementationOnce(() => new Promise((_resolve, reject) => {
        rejectSecondRequest = reject;
      })));
    render(<CancelledCheckInProbe eventId="event-id" />);

    const input = screen.getByLabelText('Código para teste de check-in F08');
    fireEvent.change(
      input,
      { target: { value: 'F08-CANCELLED-EVENT' } },
    );
    const submit = screen.getByRole('button', {
      name: 'Verificar check-in',
    });
    fireEvent.click(submit);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Evento cancelado');
    });

    fireEvent.click(submit);
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
      expect((submit as HTMLButtonElement).disabled).toBe(true);
    });
    rejectSecondRequest(new Error('network'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Não foi possível verificar o check-in. Tente novamente.',
      );
    });
    expect(
      (submit as HTMLButtonElement).disabled,
    ).toBe(false);
  });

test('does not expose a 401 message as probe feedback', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(
    JSON.stringify({ message: 'Sessão expirada' }),
    { status: 401, headers: { 'content-type': 'application/json' } },
  )));
  render(<CancelledCheckInProbe eventId="event-id" />);

  fireEvent.change(
    screen.getByLabelText('Código para teste de check-in F08'),
    { target: { value: 'F08-CANCELLED-EVENT' } },
  );
  fireEvent.click(screen.getByRole('button', {
    name: 'Verificar check-in',
  }));

  await waitFor(() => {
    expect(screen.getByRole('alert').textContent).toBe(
      'Não foi possível verificar o check-in. Tente novamente.',
    );
  });
});
