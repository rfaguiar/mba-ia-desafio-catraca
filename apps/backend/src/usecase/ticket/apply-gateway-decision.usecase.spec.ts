import { expect, test } from 'vitest';
import { Ticket } from '../../domain/ticket/ticket.entity.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/ticket-repository.fake.js';
import { ApplyGatewayDecisionUseCase } from './apply-gateway-decision.usecase.js';

const decidedAt = new Date('2027-01-10T18:00:05.000Z');

test('applies an approval only while the ticket is pending', async () => {
  const tickets = new TicketInMemoryRepository();
  const ticket = createTicket('pending');
  await tickets.save(ticket);
  const useCase = new ApplyGatewayDecisionUseCase(tickets);

  await expect(
    useCase.execute({
      ticketId: ticket.id,
      decision: 'approved',
      decidedAt,
    }),
  ).resolves.toEqual({ applied: true });
  await expect(
    useCase.execute({
      ticketId: ticket.id,
      decision: 'approved',
      decidedAt,
    }),
  ).resolves.toEqual({ applied: false });
  await expect(tickets.findById(ticket.id)).resolves.toMatchObject({
    status: 'confirmed',
    updatedAt: decidedAt,
  });
});

test('applies a decline only while the ticket is pending', async () => {
  const tickets = new TicketInMemoryRepository();
  const ticket = createTicket('pending');
  await tickets.save(ticket);
  const useCase = new ApplyGatewayDecisionUseCase(tickets);

  await expect(
    useCase.execute({
      ticketId: ticket.id,
      decision: 'declined',
      decidedAt,
    }),
  ).resolves.toEqual({ applied: true });
  await expect(
    useCase.execute({
      ticketId: ticket.id,
      decision: 'declined',
      decidedAt,
    }),
  ).resolves.toEqual({ applied: false });
  await expect(tickets.findById(ticket.id)).resolves.toMatchObject({
    status: 'declined',
    updatedAt: decidedAt,
  });
});

test.each(['confirmed', 'declined', 'cancelled', 'refunded'] as const)(
  'does not change a terminal %s ticket',
  async (status) => {
    const tickets = new TicketInMemoryRepository();
    const ticket = createTicket(status);
    await tickets.save(ticket);
    const useCase = new ApplyGatewayDecisionUseCase(tickets);

    for (const decision of ['approved', 'declined'] as const) {
      await expect(
        useCase.execute({
          ticketId: ticket.id,
          decision,
          decidedAt,
        }),
      ).resolves.toEqual({ applied: false });
    }
    await expect(tickets.findById(ticket.id)).resolves.toMatchObject({
      status,
      updatedAt: ticket.updatedAt,
    });
  },
);

test('does nothing for a missing ticket', async () => {
  const useCase = new ApplyGatewayDecisionUseCase(
    new TicketInMemoryRepository(),
  );

  await expect(
    useCase.execute({
      ticketId: 'missing',
      decision: 'declined',
      decidedAt,
    }),
  ).resolves.toEqual({ applied: false });
});

function createTicket(status: string): Ticket {
  return Ticket.restore({
    id: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
    code: 'K8P4N2Q7RT',
    eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
    participantId: null,
    buyerEmail: 'buyer@example.com',
    channel: 'partner',
    status,
    checkedIn: false,
    checkedInAt: null,
    priceCents: 10000,
    createdAt: new Date('2027-01-10T18:00:00.000Z'),
    updatedAt: new Date('2027-01-10T18:00:00.000Z'),
  });
}
