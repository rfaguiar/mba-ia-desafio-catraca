import { UnauthenticatedError } from '../../../domain/_shared/errors.js';
import { AuthorizationResourceNotFoundError } from '../../../domain/authorization/errors.js';
import type { ResolveSessionPrincipal } from '../../../usecase/session/resolve-session.dto.js';
import type { AuthorizeEventOwnerUseCase } from '../../../usecase/authorization/authorize-event-owner.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

export type AuthorizationProbeResource = {
  id: string;
  name: string;
  ownerId: string;
};

type ExecuteAuthorizeEventOwner = Pick<
  AuthorizeEventOwnerUseCase,
  'execute'
>;

export class F02AuthorizationProbeHandler implements Handler {
  constructor(
    private readonly authorizeEventOwner: ExecuteAuthorizeEventOwner,
    private readonly resources: readonly AuthorizationProbeResource[],
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const principal = request.principal;
    if (!principal) throw new UnauthenticatedError();

    const probePrincipal = toProbePrincipal(principal);
    await this.authorizeEventOwner.execute({
      principal: probePrincipal,
      ownerId: probePrincipal.id,
    });

    const eventId = request.params['eventId'];
    if (!eventId) {
      return {
        status: 200,
        body: this.resources
          .filter((resource) => resource.ownerId === probePrincipal.id)
          .map(toPublicResource),
      };
    }

    const resource = this.resources.find((candidate) => candidate.id === eventId);
    if (!resource || resource.ownerId !== probePrincipal.id) {
      throw new AuthorizationResourceNotFoundError();
    }

    await this.authorizeEventOwner.execute({
      principal: probePrincipal,
      ownerId: resource.ownerId,
    });
    return {
      status: 200,
      body: toPublicResource(resource),
    };
  }
}

function toProbePrincipal(
  principal: ResolveSessionPrincipal,
): ResolveSessionPrincipal {
  return {
    ...principal,
    id: principal.email,
  };
}

function toPublicResource(
  resource: AuthorizationProbeResource,
): Pick<AuthorizationProbeResource, 'id' | 'name'> {
  return {
    id: resource.id,
    name: resource.name,
  };
}
