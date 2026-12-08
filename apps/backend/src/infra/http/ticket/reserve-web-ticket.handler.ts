import { z } from 'zod';
import type { AuthorizeTicketPurchaseUseCase } from '../../../usecase/ticket/authorize-ticket-purchase.usecase.js';
import type { ReserveTicketUseCase } from '../../../usecase/ticket/reserve-ticket.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const paramsSchema = z.object({
  eventId: z.uuid(),
});

const bodySchema = z.object({
  cardNumber: z.string().regex(/^\d{16}$/u),
});

export class ReserveWebTicketHandler implements Handler {
  constructor(
    private readonly reserveTicket: Pick<ReserveTicketUseCase, 'execute'>,
    private readonly authorizeTicketPurchase: Pick<
      AuthorizeTicketPurchaseUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const principal = await this.authorizeTicketPurchase.execute({
      principal: request.principal ?? null,
    });
    const { eventId } = paramsSchema.parse(request.params);
    const { cardNumber } = bodySchema.parse(request.body);

    const output = await this.reserveTicket.execute({
      channel: 'web',
      eventId,
      actorId: principal.id,
      cardNumber,
    });
    return { status: 202, body: output };
  }
}
