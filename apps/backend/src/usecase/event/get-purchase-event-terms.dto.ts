import type { PurchaseEventTermsSnapshot } from '../../domain/event/purchase-event-terms.gateway.js';

export type GetPurchaseEventTermsInput = {
  eventId: string;
};

export type GetPurchaseEventTermsOutput = Readonly<
  PurchaseEventTermsSnapshot & {
    observedAt: string;
  }
>;
