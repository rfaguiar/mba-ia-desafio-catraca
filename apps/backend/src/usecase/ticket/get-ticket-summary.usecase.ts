import { TicketNotFoundError } from '../../domain/ticket/errors.js';
import type { TicketDetailQueries } from '../../domain/ticket/ticket.queries.js';
import type {
  GetTicketSummaryInput,
  GetTicketSummaryOutput,
} from './get-ticket-summary.dto.js';

export class GetTicketSummaryUseCase {
  constructor(private readonly ticketQueries: TicketDetailQueries) {}

  async execute(input: GetTicketSummaryInput): Promise<GetTicketSummaryOutput> {
    const ticket = await this.ticketQueries.getById(input.ticketId);
    if (ticket === null) throw new TicketNotFoundError();

    return {
      ticketId: ticket.ticketId,
      code: ticket.code,
      eventId: ticket.eventId,
      status: ticket.status,
      checkedIn: ticket.checkedIn,
      priceCents: ticket.priceCents,
      createdAt: ticket.createdAt,
    };
  }
}
