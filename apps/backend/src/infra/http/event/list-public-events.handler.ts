import type { ListPublicEventsUseCase } from '../../../usecase/event/list-public-events.usecase.js';
import type { Handler, HttpResponse } from '../types.js';

type ExecuteListPublicEvents = Pick<ListPublicEventsUseCase, 'execute'>;

export class ListPublicEventsHandler implements Handler {
  constructor(private readonly listPublicEvents: ExecuteListPublicEvents) {}

  async handle(): Promise<HttpResponse> {
    return {
      status: 200,
      body: await this.listPublicEvents.execute(),
    };
  }
}
