import type {
  PartnerTicketQueries,
  PartnerTicketReadModel,
} from '../../../domain/partner/partner-ticket.queries.js';
import type { TicketDetailQueries } from '../../../domain/ticket/ticket.queries.js';

export class PartnerTicketPrismaQueries implements PartnerTicketQueries {
  constructor(
    private readonly ticketQueries: TicketDetailQueries,
  ) {}

  async getById(
    ticketId: string,
  ): Promise<PartnerTicketReadModel | null> {
    const ticket = await this.ticketQueries.getById(ticketId);
    if (ticket === null) return null;

    return {
      ticketId: ticket.ticketId,
      code: ticket.code,
      eventId: ticket.eventId,
      status: ticket.status,
      checkedIn: ticket.checkedIn,
    };
  }
}
