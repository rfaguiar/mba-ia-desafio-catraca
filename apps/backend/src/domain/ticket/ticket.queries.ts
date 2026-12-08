import type { TicketStatusValue } from './ticket-status.vo.js';

export type TicketSummarySnapshot = Readonly<{
  ticketId: string;
  code: string;
  eventId: string;
  status: TicketStatusValue;
  checkedIn: boolean;
  priceCents: number;
  createdAt: string;
}>;

export interface TicketQueries {
  getById(ticketId: string): Promise<TicketSummarySnapshot | null>;
}

export interface ParticipantTicketQueries {
  getByIdForParticipant(
    ticketId: string,
    participantId: string,
  ): Promise<TicketSummarySnapshot | null>;
}
