import { describe, expect, test, vi } from 'vitest';
import type { ReserveTicketUseCase } from '../ticket/reserve-ticket.usecase.js';
import { CreatePartnerPurchaseUseCase } from './create-partner-purchase.usecase.js';

describe('CreatePartnerPurchaseUseCase', () => {
  test('delegates the partner-only context to the shared reservation', async () => {
    const execute = vi.fn().mockResolvedValue({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      status: 'pending',
      checkedIn: false,
      priceCents: 10000,
      createdAt: '2026-12-09T20:00:00.000Z',
    });
    const reserveTicket = { execute } satisfies Pick<
      ReserveTicketUseCase,
      'execute'
    >;

    const output = await new CreatePartnerPurchaseUseCase(reserveTicket).execute({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
    });

    expect(execute).toHaveBeenCalledWith({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      channel: 'partner',
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
    });
    expect(execute.mock.calls[0]?.[0]).not.toHaveProperty('actorId');
    expect(output).toEqual({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      status: 'pending',
    });
  });
});
