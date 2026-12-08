import {
  ForbiddenError,
} from '../../domain/_shared/errors.js';
import type { ListParticipantTicketQueries } from '../../domain/ticket/ticket.queries.js';
import {
  type ListParticipantTicketsInput,
  type ListParticipantTicketsOutput,
  toOutput,
} from './list-participant-tickets.dto.js';

export class ListParticipantTicketsUseCase {
  constructor(private readonly ticketQueries: ListParticipantTicketQueries) {}

  async execute(
    input: ListParticipantTicketsInput,
  ): Promise<ListParticipantTicketsOutput> {
    if (input.principal.role !== 'participant') throw new ForbiddenError();

    const tickets = await this.ticketQueries.listByParticipant(
      input.principal.id,
    );
    return toOutput(
      [...tickets].sort((left, right) =>
        right.createdAt.localeCompare(left.createdAt),
      ),
    );
  }
}
