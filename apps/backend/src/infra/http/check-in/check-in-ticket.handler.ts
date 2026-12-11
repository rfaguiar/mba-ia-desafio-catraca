import { z } from 'zod';
import type { CheckInTicketUseCase } from '../../../usecase/check-in/check-in-ticket.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const paramsSchema = z.object({
  eventId: z.uuid(),
});
const bodySchema = z
  .object({
    code: z.string().trim().min(1).max(32),
  })
  .strict();

export class CheckInTicketHandler implements Handler {
  constructor(
    private readonly checkInTicket: Pick<CheckInTicketUseCase, 'execute'>,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const { eventId } = paramsSchema.parse(request.params);
    const { code } = bodySchema.parse(request.body);
    const output = await this.checkInTicket.execute({
      principal: request.principal ?? null,
      eventId,
      code,
    });
    return { status: 200, body: output };
  }
}
