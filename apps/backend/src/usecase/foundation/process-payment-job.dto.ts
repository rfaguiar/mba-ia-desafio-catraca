import type { FoundationJob } from '../../domain/foundation/job.repository.js';
import type { PaymentDecision } from '../../domain/foundation/payment-gateway.gateway.js';

export type ProcessPaymentJobInput = {
  job: FoundationJob;
};

export type ProcessPaymentJobOutput = PaymentDecision;
