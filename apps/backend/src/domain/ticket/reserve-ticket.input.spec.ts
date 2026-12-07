import { describe, expect, expectTypeOf, test } from 'vitest';
import type {
  ReserveTicketInput,
  ReserveTicketPartnerInput,
  ReserveTicketWebInput,
} from './reserve-ticket.input.js';

describe('ReserveTicketInput', () => {
  test('uses trusted participant identity for web purchases', () => {
    const input = {
      channel: 'web',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      actorId: '123e4567-e89b-42d3-a456-426614174000',
      cardNumber: '4000000000000001',
    } satisfies ReserveTicketWebInput;

    expect(input.channel).toBe('web');
    expectTypeOf(input).toHaveProperty('actorId');
    expectTypeOf(input).not.toHaveProperty('buyerEmail');
    expectTypeOf<Extract<ReserveTicketInput, { channel: 'web' }>>().toEqualTypeOf<
      ReserveTicketWebInput
    >();
  });

  test('uses buyer email only as partner contact', () => {
    const input = {
      channel: 'partner',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      buyerEmail: 'carga@example.com',
      cardNumber: '4000000000000001',
    } satisfies ReserveTicketPartnerInput;

    expect(input.channel).toBe('partner');
    expectTypeOf(input).toHaveProperty('buyerEmail');
    expectTypeOf(input).not.toHaveProperty('actorId');
    expectTypeOf<
      Extract<ReserveTicketInput, { channel: 'partner' }>
    >().toEqualTypeOf<ReserveTicketPartnerInput>();
  });
});
