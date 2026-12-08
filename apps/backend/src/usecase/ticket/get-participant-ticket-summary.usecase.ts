import { TicketNotFoundError } from '../../domain/ticket/errors.js';
import type { ParticipantTicketQueries } from '../../domain/ticket/ticket.queries.js';
import type {
  GetParticipantTicketSummaryInput,
  GetParticipantTicketSummaryOutput,
} from './get-participant-ticket-summary.dto.js';

export class GetParticipantTicketSummaryUseCase {
  constructor(private readonly ticketQueries: ParticipantTicketQueries) {}

  async execute(
    input: GetParticipantTicketSummaryInput,
  ): Promise<GetParticipantTicketSummaryOutput> {
    const ticket = await this.ticketQueries.getByIdForParticipant(
      input.ticketId,
      input.actorId,
    );
    if (!ticket) throw new TicketNotFoundError();
    return ticket;
  }
}
