import type {
  PartnerEventQueries,
  PartnerEventReadModel,
} from '../../../domain/partner/partner-event.queries.js';

export class PartnerEventInMemoryQueries implements PartnerEventQueries {
  constructor(
    private readonly events: ReadonlyArray<PartnerEventReadModel>,
  ) {}

  async listPublished(): Promise<ReadonlyArray<PartnerEventReadModel>> {
    return [...this.events];
  }
}
