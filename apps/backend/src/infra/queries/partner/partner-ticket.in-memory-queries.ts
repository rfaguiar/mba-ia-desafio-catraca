import type {
  PartnerTicketQueries,
  PartnerTicketReadModel,
} from '../../../domain/partner/partner-ticket.queries.js';

export class PartnerTicketInMemoryQueries implements PartnerTicketQueries {
  constructor(
    private readonly tickets: ReadonlyArray<PartnerTicketReadModel>,
  ) {}

  async getById(
    ticketId: string,
  ): Promise<PartnerTicketReadModel | null> {
    return this.tickets.find((ticket) => ticket.ticketId === ticketId) ?? null;
  }
}
