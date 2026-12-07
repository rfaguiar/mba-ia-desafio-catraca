import { describe, expect, test } from 'vitest';
import { InvalidCardError } from '../../domain/ticket/errors.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/ticket-repository.fake.js';
import { ReserveTicketUseCase } from './reserve-ticket.usecase.js';

describe('ReserveTicketUseCase', () => {
  test('uses the same atomic boundary for web and partner purchases', async () => {
    const repository = new TicketInMemoryRepository({
      priceCents: 10000,
      clock: () => new Date('2026-12-07T15:00:00.000Z'),
    });
    const useCase = new ReserveTicketUseCase(repository);

    const web = await useCase.execute({
      channel: 'web',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      actorId: '123e4567-e89b-42d3-a456-426614174000',
      cardNumber: '4000000000000001',
    });
    const partner = await useCase.execute({
      channel: 'partner',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      buyerEmail: 'Buyer@Example.com',
      cardNumber: '4000000000000002',
    });

    expect(repository.reservedCommands).toEqual([
      {
        channel: 'web',
        eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
        actorId: '123e4567-e89b-42d3-a456-426614174000',
        cardSuffix: '0001',
      },
      {
        channel: 'partner',
        eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
        buyerEmail: 'buyer@example.com',
        cardSuffix: '0002',
      },
    ]);
    expect(web).toMatchObject({ status: 'pending', checkedIn: false });
    expect(partner).toMatchObject({ status: 'pending', checkedIn: false });
    expect(web).not.toHaveProperty('cardSuffix');
    expect(partner).not.toHaveProperty('cardSuffix');
  });

  test('rejects an invalid card before calling the reservation boundary', async () => {
    const repository = new TicketInMemoryRepository({
      priceCents: 10000,
      clock: () => new Date('2026-12-07T15:00:00.000Z'),
    });
    const useCase = new ReserveTicketUseCase(repository);

    await expect(useCase.execute({
      channel: 'partner',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      buyerEmail: 'buyer@example.com',
      cardNumber: '400000000000001',
    })).rejects.toBeInstanceOf(InvalidCardError);
    expect(repository.reservedCommands).toHaveLength(0);
  });
});
