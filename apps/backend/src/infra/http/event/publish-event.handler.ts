import type { PublishEventUseCase } from '../../../usecase/event/publish-event.usecase.js';
import { EventId } from '../../../domain/event/event-id.vo.js';
import { EventNotFoundError } from '../../../domain/event/errors.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecutePublishEvent = Pick<PublishEventUseCase, 'execute'>;

export class PublishEventHandler implements Handler {
  constructor(private readonly publishEvent: ExecutePublishEvent) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const eventId = request.params['eventId'] ?? '';
    if (!EventId.isValid(eventId)) throw new EventNotFoundError();

    const output = await this.publishEvent.execute({
      principal: request.principal ?? null,
      eventId,
    });
    return { status: 200, body: output };
  }
}
