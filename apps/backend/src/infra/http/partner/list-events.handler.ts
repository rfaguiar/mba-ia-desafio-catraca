import { z } from 'zod';
import { InternalAppError } from '../../../domain/_shared/errors.js';
import type { ListPartnerEventsUseCase } from '../../../usecase/partner/list-partner-events.usecase.js';
import type { Handler, HttpResponse } from '../types.js';

const partnerEventsResponseSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string().min(1),
    startsAt: z.iso.datetime({ offset: true }),
    priceCents: z.int().positive(),
    availableSeats: z.int().nonnegative(),
  }),
);

export class ListEventsHandler implements Handler {
  constructor(
    private readonly listPartnerEvents: Pick<
      ListPartnerEventsUseCase,
      'execute'
    >,
  ) {}

  async handle(): Promise<HttpResponse> {
    const events = await this.listPartnerEvents.execute();
    const parsed = partnerEventsResponseSchema.safeParse(events);
    if (!parsed.success) throw new InternalAppError();
    return {
      status: 200,
      body: parsed.data,
    };
  }
}
