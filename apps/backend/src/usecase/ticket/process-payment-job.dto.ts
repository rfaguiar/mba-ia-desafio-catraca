import type { FoundationJob } from '../../domain/foundation/job.repository.js';
import type { PaymentDecision } from '../../domain/ticket/payment-gateway.gateway.js';
import type {
  ApplyGatewayDecisionInput,
  ApplyGatewayDecisionOutput,
} from './apply-gateway-decision.dto.js';

export type ProcessPaymentJobInput = {
  job: FoundationJob;
};

export type ProcessPaymentJobOutput = Pick<PaymentDecision, 'result'> &
  ApplyGatewayDecisionOutput;

export type GatewayDecisionApplier = {
  execute(
    input: ApplyGatewayDecisionInput,
  ): Promise<ApplyGatewayDecisionOutput>;
};
