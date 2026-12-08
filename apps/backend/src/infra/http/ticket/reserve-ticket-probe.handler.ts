import { z } from 'zod';
import type { ReserveTicketUseCase } from '../../../usecase/ticket/reserve-ticket.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z.object({
  eventId: z.uuid(),
  buyerEmail: z.email(),
  cardNumber: z.string().regex(/^\d{16}$/u),
});

export class ReserveTicketProbeHandler implements Handler {
  constructor(
    private readonly reserveTicket: Pick<ReserveTicketUseCase, 'execute'>,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const input = schema.parse(request.body);
    const output = await this.reserveTicket.execute({
      channel: 'partner',
      ...input,
    });
    return { status: 202, body: output };
  }
}
