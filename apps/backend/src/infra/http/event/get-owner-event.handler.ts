import type { GetOwnerEventUseCase } from '../../../usecase/event/get-owner-event.usecase.js';
import { EventId } from '../../../domain/event/event-id.vo.js';
import { EventNotFoundError } from '../../../domain/event/errors.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecuteGetOwnerEvent = Pick<GetOwnerEventUseCase, 'execute'>;

export class GetOwnerEventHandler implements Handler {
  constructor(private readonly getOwnerEvent: ExecuteGetOwnerEvent) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const eventId = request.params['eventId'] ?? '';
    if (!EventId.isValid(eventId)) throw new EventNotFoundError();

    const output = await this.getOwnerEvent.execute({
      principal: request.principal ?? null,
      eventId,
    });
    return { status: 200, body: output };
  }
}
