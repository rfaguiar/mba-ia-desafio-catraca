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

export type ParticipantTicketSnapshot = Readonly<{
  ticketId: string;
  code: string;
  status: TicketStatusValue;
  priceCents: number;
  createdAt: string;
  event: Readonly<{
    id: string;
    name: string;
    startsAt: string;
    location: string;
  }>;
}>;

export interface TicketQueries {
  getById(ticketId: string): Promise<TicketSummarySnapshot | null>;
  listByParticipant(
    participantId: string,
  ): Promise<ReadonlyArray<ParticipantTicketSnapshot>>;
}

export type TicketDetailQueries = Pick<TicketQueries, 'getById'>;
export type ListParticipantTicketQueries = Pick<
  TicketQueries,
  'listByParticipant'
>;

export interface ParticipantTicketQueries {
  getByIdForParticipant(
    ticketId: string,
    participantId: string,
  ): Promise<TicketSummarySnapshot | null>;
}
