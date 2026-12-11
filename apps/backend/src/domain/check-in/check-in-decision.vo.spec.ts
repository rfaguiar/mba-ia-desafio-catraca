import { describe, expect, test } from 'vitest';
import { CheckInDecision } from './check-in-decision.vo.js';

const eligible = {
  belongsToEvent: true,
  eventCancelled: false,
  ticketConfirmed: true,
  checkedIn: false,
};

describe('check-in decision priority', () => {
  test.each([
    [
      { ...eligible, belongsToEvent: false, eventCancelled: true },
      'ticket_invalid_for_event',
      'Ingresso inválido para este evento',
    ],
    [
      { ...eligible, eventCancelled: true, ticketConfirmed: false },
      'event_cancelled',
      'Evento cancelado',
    ],
    [
      { ...eligible, ticketConfirmed: false, checkedIn: true },
      'ticket_not_confirmed',
      'Ingresso não confirmado',
    ],
    [
      { ...eligible, checkedIn: true },
      'ticket_already_used',
      'Ingresso já utilizado',
    ],
    [eligible, 'allowed', 'Entrada liberada'],
  ])('resolves %s before lower priorities', (input, kind, message) => {
    const decision = CheckInDecision.create(input);

    expect(decision.kind).toBe(kind);
    expect(decision.message).toBe(message);
  });
});
