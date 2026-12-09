import { describe, expect, test } from 'vitest';
import { PartnerInvalidRequestError } from '../../../domain/partner/errors.js';
import { parsePartnerPurchaseBody } from './create-purchase.handler.js';

describe('parsePartnerPurchaseBody', () => {
  test('accepts the exact purchase body and normalizes buyerEmail', () => {
    expect(parsePartnerPurchaseBody({
      buyerEmail: '  Ana@Example.COM  ',
      cardNumber: '4000000000000001',
    })).toEqual({
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
    });
  });

  test.each([
    {},
    { buyerEmail: 'ana@example.com' },
    { cardNumber: '4000000000000001' },
    {
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
      extra: true,
    },
    { buyerEmail: 'invalid', cardNumber: '4000000000000001' },
    { buyerEmail: 'ana@example.com', cardNumber: '400000000000001' },
    { buyerEmail: 'ana@example.com', cardNumber: '40000000000000001' },
    { buyerEmail: 'ana@example.com', cardNumber: '4000-0000-0000-0001' },
    { buyerEmail: 'ana@example.com', cardNumber: 4000000000000001 },
    { buyerEmail: 123, cardNumber: '4000000000000001' },
  ])('rejects malformed purchase input without returning details', (body) => {
    expect(() => parsePartnerPurchaseBody(body)).toThrow(
      PartnerInvalidRequestError,
    );
  });
});
