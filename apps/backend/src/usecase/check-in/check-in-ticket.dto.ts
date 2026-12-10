import type { AtomicCheckInResult } from '../../domain/check-in/check-in.gateway.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import {
  type OperationalPanelOutput,
  toOperationalPanelOutput,
} from './get-operational-panel.dto.js';

export type CheckInTicketInput = {
  principal: ResolveSessionPrincipal | null;
  eventId: string;
  code: string;
};

export type CheckInTicketOutput = {
  message: 'Entrada liberada';
  ticket: {
    ticketId: string;
    eventId: string;
    code: string;
    status: 'confirmed';
    checkedIn: true;
    checkedInAt: string;
  };
  dashboard: OperationalPanelOutput;
};

export function toCheckInTicketOutput(
  result: AtomicCheckInResult,
): CheckInTicketOutput {
  return {
    message: 'Entrada liberada',
    ticket: {
      ticketId: result.ticket.ticketId,
      eventId: result.ticket.eventId,
      code: result.ticket.code,
      status: result.ticket.status,
      checkedIn: result.ticket.checkedIn,
      checkedInAt: result.ticket.checkedInAt.toISOString(),
    },
    dashboard: toOperationalPanelOutput(result.dashboard),
  };
}
