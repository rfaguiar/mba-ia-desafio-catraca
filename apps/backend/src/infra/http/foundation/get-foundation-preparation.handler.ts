import { z } from 'zod';
import { InvalidFoundationConsumerError } from '../../../domain/foundation/errors.js';
import type { GetFoundationPreparationUseCase } from '../../../usecase/foundation/get-foundation-preparation.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const querySchema = z.object({
  consumer: z.enum(['F02', 'F03', 'F04', 'F06']),
});

export class GetFoundationPreparationHandler implements Handler {
  constructor(
    private readonly getFoundationPreparation: GetFoundationPreparationUseCase,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const parsed = querySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new InvalidFoundationConsumerError();
    }

    const output = await this.getFoundationPreparation.execute({
      consumer: parsed.data.consumer,
    });
    return {
      status: 200,
      body: output,
      headers: {
        'x-foundation-session-forwarded': request.headers['cookie']
          ? 'yes'
          : 'no',
      },
    };
  }
}
