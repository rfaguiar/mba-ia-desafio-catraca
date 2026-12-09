import type { TicketStatusValue } from '../ticket/ticket-status.vo.js';

export type PartnerTicketReadModel = Readonly<{
  ticketId: string;
  code: string;
  eventId: string;
  status: TicketStatusValue;
  checkedIn: boolean;
}>;

export interface PartnerTicketQueries {
  getById(ticketId: string): Promise<PartnerTicketReadModel | null>;
}
