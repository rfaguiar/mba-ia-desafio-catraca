import { describe, expect, test, vi } from 'vitest';
import { PartnerInvalidRequestError } from '../../../domain/partner/errors.js';
import { toHttpResponse } from '../error-handler.js';
import {
  CreatePurchaseHandler,
  parsePartnerPurchaseBody,
} from './create-purchase.handler.js';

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

  test('accepts 320 characters and rejects 321 after normalization', () => {
    const domain = [
      'b'.repeat(63),
      'c'.repeat(63),
      'd'.repeat(63),
      'e'.repeat(63),
    ].join('.');
    const limit = `${'a'.repeat(64)}@${domain}`;

    expect(limit).toHaveLength(320);
    expect(() => parsePartnerPurchaseBody({
      buyerEmail: limit,
      cardNumber: '4000000000000001',
    })).not.toThrow();
    expect(() => parsePartnerPurchaseBody({
      buyerEmail: `${limit}x`,
      cardNumber: '4000000000000001',
    })).toThrow(PartnerInvalidRequestError);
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
    try {
      parsePartnerPurchaseBody(body);
      throw new Error('Expected invalid purchase body');
    } catch (error) {
      expect(error).toBeInstanceOf(PartnerInvalidRequestError);
      const response = toHttpResponse(error);
      expect(response).toEqual({
        status: 422,
        body: { error: 'invalid_request' },
      });
      expect(JSON.stringify(response)).not.toContain('4000000000000001');
    }
  });

  test('does not invoke the purchase operation for an invalid body', async () => {
    const execute = vi.fn();
    const handler = new CreatePurchaseHandler({ execute });

    await expect(handler.handle({
      method: 'POST',
      path: '/api/partner/events/missing/purchases',
      params: { eventId: 'missing' },
      query: {},
      headers: {},
      body: {
        buyerEmail: 'invalid',
        cardNumber: '4000000000000001',
      },
    })).rejects.toThrow(PartnerInvalidRequestError);
    expect(execute).not.toHaveBeenCalled();
  });

  test('returns exactly the pending tuple after reservation completes', async () => {
    let reservationCompleted = false;
    const execute = vi.fn(async () => {
      await Promise.resolve();
      reservationCompleted = true;
      return {
        ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
        code: 'K8P4N2Q7RT',
        status: 'pending' as const,
        eventId: 'internal',
        checkedIn: false,
        buyerEmail: 'ana@example.com',
        cardNumber: '4000000000000001',
      };
    });
    const handler = new CreatePurchaseHandler({ execute });

    const response = await handler.handle({
      method: 'POST',
      path: '/api/partner/events/9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd/purchases',
      params: {
        eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      },
      query: {},
      headers: {},
      body: {
        buyerEmail: 'ana@example.com',
        cardNumber: '4000000000000001',
      },
    });

    expect(reservationCompleted).toBe(true);
    expect(response).toEqual({
      status: 202,
      body: {
        ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
        code: 'K8P4N2Q7RT',
        status: 'pending',
      },
    });
  });
});
