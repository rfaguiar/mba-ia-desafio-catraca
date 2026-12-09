import type {
  ListParticipantTicketsUseCase,
} from '../../../usecase/ticket/list-participant-tickets.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

export class ListParticipantTicketsHandler implements Handler {
  constructor(
    private readonly listParticipantTickets: Pick<
      ListParticipantTicketsUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const output = await this.listParticipantTickets.execute({
      principal: request.principal!,
    });
    return { status: 200, body: output };
  }
}
