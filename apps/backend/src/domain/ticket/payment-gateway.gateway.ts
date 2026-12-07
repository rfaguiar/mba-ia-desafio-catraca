export type PaymentDecision = {
  result: 'approved' | 'declined';
  delayMs: number;
  delayRangeMs: readonly [number, number];
};

export interface PaymentGateway {
  process(cardSuffix: string): Promise<PaymentDecision>;
}
