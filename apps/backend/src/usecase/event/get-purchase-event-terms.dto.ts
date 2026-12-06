import type { PurchaseEventTermsSnapshot } from '../../domain/event/purchase-event-terms.queries.js';

export type GetPurchaseEventTermsInput = {
  eventId: string;
};

export type GetPurchaseEventTermsOutput = Readonly<
  PurchaseEventTermsSnapshot & {
    observedAt: string;
  }
>;
