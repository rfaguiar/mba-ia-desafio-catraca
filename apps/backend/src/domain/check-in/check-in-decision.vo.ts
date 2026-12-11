export type CheckInDecisionKind =
  | 'ticket_invalid_for_event'
  | 'event_cancelled'
  | 'ticket_not_confirmed'
  | 'ticket_already_used'
  | 'allowed';

export type CheckInDecisionInput = {
  belongsToEvent: boolean;
  eventCancelled: boolean;
  ticketConfirmed: boolean;
  checkedIn: boolean;
};

export class CheckInDecision {
  private constructor(readonly kind: CheckInDecisionKind) {}

  static create(input: CheckInDecisionInput): CheckInDecision {
    if (!input.belongsToEvent) {
      return new CheckInDecision('ticket_invalid_for_event');
    }
    if (input.eventCancelled) {
      return new CheckInDecision('event_cancelled');
    }
    if (!input.ticketConfirmed) {
      return new CheckInDecision('ticket_not_confirmed');
    }
    if (input.checkedIn) {
      return new CheckInDecision('ticket_already_used');
    }
    return new CheckInDecision('allowed');
  }

  get message(): string {
    const messages: Record<CheckInDecisionKind, string> = {
      ticket_invalid_for_event: 'Ingresso inválido para este evento',
      event_cancelled: 'Evento cancelado',
      ticket_not_confirmed: 'Ingresso não confirmado',
      ticket_already_used: 'Ingresso já utilizado',
      allowed: 'Entrada liberada',
    };
    return messages[this.kind];
  }
}
