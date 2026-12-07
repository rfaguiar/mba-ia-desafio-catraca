import type { ReserveTicketInput as DomainReserveTicketInput } from '../../domain/ticket/reserve-ticket.input.js';
import type { TicketSummarySnapshot } from '../../domain/ticket/ticket.queries.js';
import type { Ticket } from '../../domain/ticket/ticket.entity.js';

export type ReserveTicketInput = DomainReserveTicketInput;

export type ReserveTicketOutput = TicketSummarySnapshot;

export function toReserveTicketOutput(ticket: Ticket): ReserveTicketOutput {
  return {
    ticketId: ticket.id,
    code: ticket.code,
    eventId: ticket.eventId,
    status: ticket.status,
    checkedIn: ticket.checkedIn,
    priceCents: ticket.priceCents,
    createdAt: ticket.createdAt.toISOString(),
  };
}
