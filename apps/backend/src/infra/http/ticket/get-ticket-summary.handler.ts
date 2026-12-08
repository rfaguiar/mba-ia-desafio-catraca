import { z } from 'zod';
import type { GetTicketSummaryUseCase } from '../../../usecase/ticket/get-ticket-summary.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z.object({
  ticketId: z.uuid(),
});

export class GetTicketSummaryHandler implements Handler {
  constructor(
    private readonly getTicketSummary: Pick<
      GetTicketSummaryUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const input = schema.parse(request.params);
    const output = await this.getTicketSummary.execute(input);
    return { status: 200, body: output };
  }
}
