import type { TicketRepository } from '../../domain/ticket/ticket.repository.js';
import type {
  ApplyGatewayDecisionInput,
  ApplyGatewayDecisionOutput,
} from './apply-gateway-decision.dto.js';

export class ApplyGatewayDecisionUseCase {
  constructor(private readonly tickets: TicketRepository) {}

  async execute(
    input: ApplyGatewayDecisionInput,
  ): Promise<ApplyGatewayDecisionOutput> {
    const applied =
      input.decision === 'approved'
        ? await this.tickets.confirmPending(input.ticketId, input.decidedAt)
        : await this.tickets.declinePending(input.ticketId, input.decidedAt);
    return { applied };
  }
}
