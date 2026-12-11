import { z } from 'zod';
import type { CancelEventUseCase } from '../../../usecase/event/cancel-event.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z.object({ confirmed: z.literal(true) }).strict();

type ExecuteCancelEvent = Pick<CancelEventUseCase, 'execute'>;

export class CancelEventHandler implements Handler {
  constructor(private readonly cancelEvent: ExecuteCancelEvent) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const body = schema.parse(request.body);
    return {
      status: 200,
      body: await this.cancelEvent.execute({
        principal: request.principal ?? null,
        eventId: request.params['eventId'] ?? '',
        confirmed: body.confirmed,
      }),
    };
  }
}
