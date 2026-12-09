import { describe, expect, test } from 'vitest';
import {
  PartnerEventNotAvailableError,
  PartnerInvalidRequestError,
  PartnerSoldOutError,
  PartnerTicketNotFoundError,
  PartnerUnauthorizedError,
} from './errors.js';

describe('partner public errors', () => {
  test.each([
    [new PartnerUnauthorizedError(), 'unauthorized', 401],
    [new PartnerInvalidRequestError(), 'invalid_request', 422],
    [new PartnerEventNotAvailableError(), 'event_not_available', 404],
    [new PartnerSoldOutError(), 'sold_out', 409],
    [new PartnerTicketNotFoundError(), 'ticket_not_found', 404],
  ])('exposes stable partner error %#', (error, code, status) => {
    expect(error).toMatchObject({ code, status });
    expect(JSON.stringify(error)).not.toContain(error.message);
  });
});
