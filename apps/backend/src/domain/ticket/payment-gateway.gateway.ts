import type { PaymentGateway as FoundationPaymentGateway } from '../foundation/payment-gateway.gateway.js';

export type {
  PaymentDecision,
} from '../foundation/payment-gateway.gateway.js';

export interface PaymentGateway extends FoundationPaymentGateway {}
