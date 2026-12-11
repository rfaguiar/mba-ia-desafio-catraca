import { ConflictError, DomainError } from '../_shared/errors.js';

export class TicketInvalidForEventError extends DomainError {
  readonly code = 'ticket_invalid_for_event';
  readonly status = 422;

  constructor() {
    super('Ingresso inválido para este evento');
  }
}

export class EventCancelledForCheckInError extends ConflictError {
  readonly code = 'event_cancelled';
  readonly status = 409;

  constructor() {
    super('Evento cancelado');
  }
}

export class TicketNotConfirmedError extends ConflictError {
  readonly code = 'ticket_not_confirmed';
  readonly status = 409;

  constructor() {
    super('Ingresso não confirmado');
  }
}

export class TicketAlreadyUsedError extends ConflictError {
  readonly code = 'ticket_already_used';
  readonly status = 409;

  constructor() {
    super('Ingresso já utilizado');
  }
}
