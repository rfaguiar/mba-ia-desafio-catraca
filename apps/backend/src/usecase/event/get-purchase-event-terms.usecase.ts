import type { PurchaseEventTermsQueries } from '../../domain/event/purchase-event-terms.queries.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type {
  GetPurchaseEventTermsInput,
  GetPurchaseEventTermsOutput,
} from './get-purchase-event-terms.dto.js';

export class GetPurchaseEventTermsUseCase {
  constructor(
    private readonly queries: PurchaseEventTermsQueries,
    private readonly clock: () => Date,
  ) {}

  async execute(
    input: GetPurchaseEventTermsInput,
  ): Promise<GetPurchaseEventTermsOutput> {
    const terms = await this.queries.getPublishedTerms(input.eventId);
    if (!terms) throw new EventNotFoundError();

    return Object.freeze({
      ...terms,
      observedAt: this.clock().toISOString(),
    });
  }
}
