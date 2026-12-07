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
    const applied = await this.tickets.confirmPending(
      input.ticketId,
      input.decidedAt,
    );
    return { applied };
  }
}
