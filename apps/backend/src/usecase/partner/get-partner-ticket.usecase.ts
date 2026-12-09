import { PartnerTicketNotFoundError } from '../../domain/partner/errors.js';
import type { PartnerTicketQueries } from '../../domain/partner/partner-ticket.queries.js';
import {
  type GetPartnerTicketInput,
  type GetPartnerTicketOutput,
  toPartnerTicketOutput,
} from './get-partner-ticket.dto.js';

export class GetPartnerTicketUseCase {
  constructor(private readonly tickets: PartnerTicketQueries) {}

  async execute(
    input: GetPartnerTicketInput,
  ): Promise<GetPartnerTicketOutput> {
    const ticket = await this.tickets.getById(input.ticketId);
    if (ticket === null) throw new PartnerTicketNotFoundError();
    return toPartnerTicketOutput(ticket);
  }
}
