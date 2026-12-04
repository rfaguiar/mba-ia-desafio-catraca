import { UnauthenticatedError } from '../../../domain/_shared/errors.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

export class GetSessionHandler implements Handler {
  async handle(request: HttpRequest): Promise<HttpResponse> {
    if (!request.principal) throw new UnauthenticatedError();

    return {
      status: 200,
      body: { user: request.principal },
      headers: {
        'cache-control': 'no-store',
      },
    };
  }
}
