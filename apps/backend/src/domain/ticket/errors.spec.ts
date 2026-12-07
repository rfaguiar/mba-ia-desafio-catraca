import { describe, expect, test } from 'vitest';
import {
  EventNotAvailableError,
  InvalidBuyerEmailError,
  InvalidCardError,
  InvalidSaleChannelError,
  InvalidTicketCodeError,
  InvalidTicketIdentityError,
  InvalidTicketPriceError,
  InvalidTicketStatusError,
  ReservationConflictError,
  SoldOutError,
} from './errors.js';

describe('ticket public errors', () => {
  test.each([
    [new InvalidCardError(), 'invalid_card', 422],
    [new InvalidBuyerEmailError(), 'invalid_buyer_email', 422],
    [new EventNotAvailableError(), 'event_not_available', 404],
    [new SoldOutError(), 'sold_out', 409],
    [new ReservationConflictError(), 'reservation_conflict', 500],
  ])('exposes stable reservation error %#', (error, code, status) => {
    expect(error).toMatchObject({ code, status });
  });

  test.each([
    [new InvalidTicketCodeError(), 'invalid_request', 422],
    [new InvalidTicketStatusError('unknown'), 'invalid_request', 422],
    [new InvalidSaleChannelError('retail'), 'invalid_request', 422],
    [new InvalidTicketPriceError(), 'invalid_request', 422],
    [new InvalidTicketIdentityError(), 'invalid_request', 422],
  ])('exposes stable language error %#', (error, code, status) => {
    expect(error).toMatchObject({ code, status });
  });
});
