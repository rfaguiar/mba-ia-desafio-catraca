import { UnauthenticatedError } from '../../../domain/_shared/errors.js';
import type { ReadF02AuthorizationResourcesUseCase } from '../../../usecase/authorization/read-f02-authorization-resources.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecuteReadF02AuthorizationResources = Pick<
  ReadF02AuthorizationResourcesUseCase,
  'execute'
>;

export class F02AuthorizationProbeHandler implements Handler {
  constructor(
    private readonly readResources: ExecuteReadF02AuthorizationResources,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const principal = request.principal;
    if (!principal) throw new UnauthenticatedError();

    const body = await this.readResources.execute({
      principal,
      ...(request.params['eventId']
        ? { eventId: request.params['eventId'] }
        : {}),
    });
    return {
      status: 200,
      body,
    };
  }
}
