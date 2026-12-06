import type { ListOwnerEventsUseCase } from '../../../usecase/event/list-owner-events.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecuteListOwnerEvents = Pick<ListOwnerEventsUseCase, 'execute'>;

export class ListOwnerEventsHandler implements Handler {
  constructor(private readonly listOwnerEvents: ExecuteListOwnerEvents) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const output = await this.listOwnerEvents.execute({
      principal: request.principal ?? null,
    });
    return { status: 200, body: output };
  }
}
