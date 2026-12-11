import { EventOperabilityPolicy } from '../../domain/event/event-operability.policy.js';

export type CancelledTicketCheckInOutput = Readonly<{
  status: 200 | 409 | 422;
  message: string;
}>;

const classificationMessages = {
  invalid: [422, 'Ingresso inválido para este evento'],
  cancelled: [409, 'Evento cancelado'],
  not_confirmed: [409, 'Ingresso não confirmado'],
  used: [409, 'Ingresso já utilizado'],
  allowed: [200, 'Entrada liberada'],
} as const;

export function classifyCancelledTicketCheckIn(input: {
  belongsToEvent: boolean;
  eventStatus: string;
  ticketStatus: string | null;
  checkedIn: boolean;
}): CancelledTicketCheckInOutput {
  const classification = EventOperabilityPolicy.classifyCheckIn(input);
  const [status, message] = classificationMessages[classification];
  return { status, message };
}
