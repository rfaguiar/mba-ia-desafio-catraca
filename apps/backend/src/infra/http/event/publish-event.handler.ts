import type { PublishEventUseCase } from '../../../usecase/event/publish-event.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecutePublishEvent = Pick<PublishEventUseCase, 'execute'>;

export class PublishEventHandler implements Handler {
  constructor(private readonly publishEvent: ExecutePublishEvent) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const output = await this.publishEvent.execute({
      principal: request.principal ?? null,
      eventId: request.params['eventId'] ?? '',
    });
    return { status: 200, body: output };
  }
}
