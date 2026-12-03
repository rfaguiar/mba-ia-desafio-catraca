import type { PaymentGateway } from '../../domain/foundation/payment-gateway.gateway.js';
import type {
  ProcessPaymentJobInput,
  ProcessPaymentJobOutput,
} from './process-payment-job.dto.js';

export class ProcessPaymentJobUseCase {
  constructor(private readonly paymentGateway: PaymentGateway) {}

  async execute(input: ProcessPaymentJobInput): Promise<ProcessPaymentJobOutput> {
    const cardSuffix = input.job.payload['cardSuffix'];
    if (typeof cardSuffix !== 'string' || !/^\d{4}$/.test(cardSuffix)) {
      throw new Error('Payment preparation job requires a card suffix');
    }

    return this.paymentGateway.process(cardSuffix);
  }
}
