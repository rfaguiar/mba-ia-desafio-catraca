import type { GetOwnerEventUseCase } from '../../../usecase/event/get-owner-event.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecuteGetOwnerEvent = Pick<GetOwnerEventUseCase, 'execute'>;

export class GetOwnerEventHandler implements Handler {
  constructor(private readonly getOwnerEvent: ExecuteGetOwnerEvent) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const output = await this.getOwnerEvent.execute({
      principal: request.principal ?? null,
      eventId: request.params['eventId'] ?? '',
    });
    return { status: 200, body: output };
  }
}
