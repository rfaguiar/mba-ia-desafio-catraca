// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { EventManagementActions } from '../app/organizer/events/[eventId]/event-management-actions';
import { cancelEvent } from '../lib/event-api';
import type * as EventApiModule from '../lib/event-api';

const replace = vi.fn();
const refresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, refresh }),
}));

vi.mock('../lib/event-api', async (importOriginal) => ({
  ...await importOriginal<typeof EventApiModule>(),
  cancelEvent: vi.fn(),
}));

const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(): void {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(): void {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterAll(() => {
  HTMLDialogElement.prototype.showModal = originalShowModal;
  HTMLDialogElement.prototype.close = originalClose;
});

afterEach(() => {
  cleanup();
  replace.mockReset();
  refresh.mockReset();
  vi.mocked(cancelEvent).mockReset();
});

describe('event cancellation', () => {
  test('only offers cancellation for a published event', () => {
    const { rerender } = render(
      <EventManagementActions event={publishedEvent} />,
    );
    expect(screen.getByRole('button', { name: 'Cancelar evento' }))
      .toBeTruthy();

    rerender(
      <EventManagementActions
        event={{ ...publishedEvent, status: 'cancelled' }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Cancelar evento' }))
      .toBeNull();

    rerender(
      <EventManagementActions
        event={{ ...publishedEvent, status: 'draft' }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Cancelar evento' }))
      .toBeNull();
  });

  test('opens an explicit irreversible confirmation without mutating', async () => {
    const user = userEvent.setup();
    render(<EventManagementActions event={publishedEvent} />);

    await user.click(screen.getByRole('button', { name: 'Cancelar evento' }));

    const dialog = screen.getByRole('dialog', {
      name: 'Cancelar evento?',
    });
    expect(dialog.textContent).toContain('Esta ação é irreversível.');
    expect(
      (screen.getByRole('button', {
        name: 'Confirmar cancelamento',
      }) as HTMLButtonElement).disabled,
    ).toBe(false);
    expect(cancelEvent).not.toHaveBeenCalled();
  });

  test('keeps the reopened dialog visible during a Strict Mode close event',
    async () => {
      const user = userEvent.setup();
      const previousClose = HTMLDialogElement.prototype.close;
      HTMLDialogElement.prototype.close = function close(): void {
        this.removeAttribute('open');
        queueMicrotask(() => this.dispatchEvent(new Event('close')));
      };
      try {
        render(
          <StrictMode>
            <EventManagementActions event={publishedEvent} />
          </StrictMode>,
        );
        await user.click(screen.getByRole('button', {
          name: 'Cancelar evento',
        }));
        await waitFor(() => {
          expect(screen.getByRole('dialog', {
            name: 'Cancelar evento?',
          }).hasAttribute('open')).toBe(true);
        });
      } finally {
        HTMLDialogElement.prototype.close = previousClose;
      }
    });

  test('focuses the confirmation and restores focus after Escape', async () => {
    const user = userEvent.setup();
    render(<EventManagementActions event={publishedEvent} />);
    const trigger = screen.getByRole('button', { name: 'Cancelar evento' });

    trigger.focus();
    await user.keyboard('{Enter}');
    const confirmation = screen.getByRole('button', {
      name: 'Confirmar cancelamento',
    });
    expect(document.activeElement).toBe(confirmation);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(cancelEvent).not.toHaveBeenCalled();
  });

  test('disables pending controls and prevents duplicate cancellation', async () => {
    const user = userEvent.setup();
    let resolveCancellation!: (value: ReturnType<typeof cancellation>) => void;
    vi.mocked(cancelEvent).mockImplementation(() => new Promise((resolve) => {
      resolveCancellation = resolve;
    }));
    render(<EventManagementActions event={publishedEvent} />);
    await user.click(screen.getByRole('button', { name: 'Cancelar evento' }));
    const confirm = screen.getByRole('button', {
      name: 'Confirmar cancelamento',
    });

    await user.dblClick(confirm);

    expect(cancelEvent).toHaveBeenCalledTimes(1);
    expect(
      (screen.getByRole('button', { name: 'Cancelando…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Voltar' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    resolveCancellation(cancellation());
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith(publishedEvent.managementUrl);
      expect(refresh).toHaveBeenCalledTimes(1);
    });
  });

  test('keeps the dialog open and permits retry after an error', async () => {
    const user = userEvent.setup();
    vi.mocked(cancelEvent).mockRejectedValueOnce(new Error('network'));
    render(<EventManagementActions event={publishedEvent} />);
    await user.click(screen.getByRole('button', { name: 'Cancelar evento' }));

    await user.click(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    );

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Não foi possível cancelar o evento. Tente novamente.',
    );
    expect(
      (screen.getByRole('button', {
        name: 'Confirmar cancelamento',
      }) as HTMLButtonElement).disabled,
    ).toBe(false);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});

const publishedEvent = {
  id: 'event-1',
  managementUrl: '/organizer/events/event-1',
  status: 'published' as const,
};

function cancellation() {
  return {
    eventId: 'event-1',
    status: 'cancelled' as const,
    cancelledAt: '2027-01-10T18:00:00.000Z',
    refundedCount: 1,
    cancelledCount: 1,
    availableSeats: 0 as const,
    revenueCents: 0 as const,
    idempotent: false,
  };
}
