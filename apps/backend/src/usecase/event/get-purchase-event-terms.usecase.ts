import type { PurchaseEventTermsGateway } from '../../domain/event/purchase-event-terms.gateway.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import type {
  GetPurchaseEventTermsInput,
  GetPurchaseEventTermsOutput,
} from './get-purchase-event-terms.dto.js';

export class GetPurchaseEventTermsUseCase {
  constructor(
    private readonly gateway: PurchaseEventTermsGateway,
    private readonly clock: () => Date,
  ) {}

  async execute(
    input: GetPurchaseEventTermsInput,
  ): Promise<GetPurchaseEventTermsOutput> {
    const terms = await this.gateway.findPublished(input.eventId);
    if (!terms) throw new EventNotFoundError();

    return Object.freeze({
      ...terms,
      observedAt: this.clock().toISOString(),
    });
  }
}
