// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EventCard } from './event-card';

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(cleanup);

describe('public event card', () => {
  test.each([true, false])(
    'never offers purchase for a terminal event (authenticated=%s)',
    (canPurchase) => {
      render(
        <EventCard
          event={{
            id: 'event-1',
            name: 'Evento terminal',
            startsAt: '2027-01-20T21:00:00.000Z',
            location: 'Sala A',
            priceCents: 10_000,
            availableSeats: 5,
            status: 'cancelled',
          }}
          canPurchase={canPurchase}
        />,
      );

      expect(screen.queryByRole('button')).toBeNull();
      expect(screen.queryByRole('link', { name: 'Comprar ingresso' }))
        .toBeNull();
      expect(screen.getByRole('status').textContent).toBe('Evento cancelado');
    },
  );
});
