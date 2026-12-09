import { describe, expect, test } from 'vitest';
import { toPartnerReservationInput } from './create-partner-purchase.dto.js';

describe('toPartnerReservationInput', () => {
  test('creates only the partner reservation context without identity', () => {
    const input = {
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
      actorId: 'must-not-leak',
      principal: { id: 'must-not-resolve' },
    };

    expect(toPartnerReservationInput(input)).toEqual({
      eventId: input.eventId,
      channel: 'partner',
      buyerEmail: input.buyerEmail,
      cardNumber: input.cardNumber,
    });
  });
});
