import { z } from 'zod';
import type { AuthorizeTicketPurchaseUseCase } from '../../../usecase/ticket/authorize-ticket-purchase.usecase.js';
import type { GetParticipantTicketSummaryUseCase } from '../../../usecase/ticket/get-participant-ticket-summary.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z.object({
  ticketId: z.uuid(),
});

export class GetParticipantTicketSummaryHandler implements Handler {
  constructor(
    private readonly getTicket: Pick<
      GetParticipantTicketSummaryUseCase,
      'execute'
    >,
    private readonly authorizeTicketPurchase: Pick<
      AuthorizeTicketPurchaseUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const principal = await this.authorizeTicketPurchase.execute({
      principal: request.principal ?? null,
    });
    const { ticketId } = schema.parse(request.params);
    const output = await this.getTicket.execute({
      ticketId,
      actorId: principal.id,
    });
    return { status: 200, body: output };
  }
}
