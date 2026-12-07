import type { PaymentGateway } from '../../domain/ticket/payment-gateway.gateway.js';
import type {
  GatewayDecisionApplier,
  ProcessPaymentJobInput,
  ProcessPaymentJobOutput,
} from './process-payment-job.dto.js';

export class ProcessPaymentJobUseCase {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly decisions: GatewayDecisionApplier,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(
    input: ProcessPaymentJobInput,
  ): Promise<ProcessPaymentJobOutput> {
    const { job } = input;
    if (job.kind !== 'process_payment') {
      throw new Error('Ticket worker expects a process_payment job');
    }
    if (!job.ticketId) {
      throw new Error('Ticket payment job requires a ticket id');
    }
    const keys = Object.keys(job.payload);
    const cardSuffix = job.payload['cardSuffix'];
    if (
      keys.length !== 1 ||
      typeof cardSuffix !== 'string' ||
      !/^\d{4}$/u.test(cardSuffix)
    ) {
      throw new Error('Ticket payment job requires only a card suffix');
    }

    const decision = await this.gateway.process(cardSuffix, job.createdAt);
    const result = await this.decisions.execute({
      ticketId: job.ticketId,
      decision: decision.result,
      decidedAt: this.now(),
    });
    return {
      result: decision.result,
      applied: result.applied,
    };
  }
}
