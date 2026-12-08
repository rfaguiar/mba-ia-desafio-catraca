import type { TicketSummarySnapshot } from '../../domain/ticket/ticket.queries.js';

export type GetParticipantTicketSummaryInput = Readonly<{
  ticketId: string;
  actorId: string;
}>;

export type GetParticipantTicketSummaryOutput = TicketSummarySnapshot;
