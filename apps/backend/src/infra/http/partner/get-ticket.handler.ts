import { z } from 'zod';
import { InternalAppError } from '../../../domain/_shared/errors.js';
import { PartnerTicketNotFoundError } from '../../../domain/partner/errors.js';
import { ticketStatuses } from '../../../domain/ticket/ticket-status.vo.js';
import type { GetPartnerTicketUseCase } from '../../../usecase/partner/get-partner-ticket.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const ticketIdSchema = z.uuid();
const ticketResponseSchema = z.object({
  ticketId: z.uuid(),
  code: z.string().min(1),
  eventId: z.uuid(),
  status: z.enum(ticketStatuses),
  checkedIn: z.boolean(),
});

export class GetTicketHandler implements Handler {
  constructor(
    private readonly getPartnerTicket: Pick<
      GetPartnerTicketUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const parsed = ticketIdSchema.safeParse(request.params['ticketId']);
    if (!parsed.success) throw new PartnerTicketNotFoundError();

    const ticket = await this.getPartnerTicket.execute({
      ticketId: parsed.data,
    });
    const response = ticketResponseSchema.safeParse(ticket);
    if (!response.success) throw new InternalAppError();
    return {
      status: 200,
      body: response.data,
    };
  }
}
