import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { TicketQueries } from '../../domain/ticket/ticket.queries.js';
import {
  type ListParticipantTicketsInput,
  type ListParticipantTicketsOutput,
  toOutput,
} from './list-participant-tickets.dto.js';

export class ListParticipantTicketsUseCase {
  constructor(private readonly ticketQueries: TicketQueries) {}

  async execute(
    input: ListParticipantTicketsInput,
  ): Promise<ListParticipantTicketsOutput> {
    if (!input.principal) throw new UnauthenticatedError();
    if (input.principal.role !== 'participant') throw new ForbiddenError();

    const tickets = await this.ticketQueries.listByParticipant(
      input.principal.id,
    );
    return toOutput(tickets);
  }
}
