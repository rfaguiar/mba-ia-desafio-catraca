import type { GetHealthUseCase } from '../../../usecase/health/get-health.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

export class GetHealthHandler implements Handler {
  constructor(private readonly getHealth: GetHealthUseCase) {}

  async handle(_request: HttpRequest): Promise<HttpResponse> {
    const output = await this.getHealth.execute({});
    return {
      status: 'error' in output ? 503 : 200,
      body: output,
    };
  }
}
