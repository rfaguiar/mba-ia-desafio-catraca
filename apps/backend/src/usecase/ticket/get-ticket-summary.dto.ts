import type { TicketSummarySnapshot } from '../../domain/ticket/ticket.queries.js';

export type GetTicketSummaryInput = Readonly<{
  ticketId: string;
}>;

export type GetTicketSummaryOutput = TicketSummarySnapshot;
