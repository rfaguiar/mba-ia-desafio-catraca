import { describe, expect, test } from 'vitest';
import {
  EventCancelledForCheckInError,
  TicketAlreadyUsedError,
  TicketInvalidForEventError,
  TicketNotConfirmedError,
} from './errors.js';

describe('check-in errors', () => {
  test.each([
    [TicketInvalidForEventError, 422, 'ticket_invalid_for_event'],
    [EventCancelledForCheckInError, 409, 'event_cancelled'],
    [TicketNotConfirmedError, 409, 'ticket_not_confirmed'],
    [TicketAlreadyUsedError, 409, 'ticket_already_used'],
  ])('exposes %s as a stable public decision', (ErrorType, status, code) => {
    const error = new ErrorType();

    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
    expect(error.message).not.toBe('');
  });
});
