import { z } from 'zod';
import type { GetOperationalPanelUseCase } from '../../../usecase/check-in/get-operational-panel.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const paramsSchema = z.object({
  eventId: z.uuid(),
});

export class GetOperationalPanelHandler implements Handler {
  constructor(
    private readonly getOperationalPanel: Pick<
      GetOperationalPanelUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const { eventId } = paramsSchema.parse(request.params);
    const output = await this.getOperationalPanel.execute({
      principal: request.principal ?? null,
      eventId,
    });
    return { status: 200, body: output };
  }
}
