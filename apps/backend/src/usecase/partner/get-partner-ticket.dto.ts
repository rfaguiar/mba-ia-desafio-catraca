import type { PartnerTicketReadModel } from '../../domain/partner/partner-ticket.queries.js';

export type GetPartnerTicketInput = Readonly<{
  ticketId: string;
}>;

export type GetPartnerTicketOutput = PartnerTicketReadModel;

export function toPartnerTicketOutput(
  ticket: PartnerTicketReadModel,
): GetPartnerTicketOutput {
  return {
    ticketId: ticket.ticketId,
    code: ticket.code,
    eventId: ticket.eventId,
    status: ticket.status,
    checkedIn: ticket.checkedIn,
  };
}
