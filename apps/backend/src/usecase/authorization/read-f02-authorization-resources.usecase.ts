import { AuthorizationResourceNotFoundError } from '../../domain/authorization/errors.js';
import type { AuthorizeEventOwnerUseCase } from './authorize-event-owner.usecase.js';
import type {
  AuthorizationProbeResource,
  AuthorizationProbeResourceOutput,
  ReadF02AuthorizationResourcesInput,
  ReadF02AuthorizationResourcesOutput,
} from './read-f02-authorization-resources.dto.js';

type ExecuteAuthorizeEventOwner = Pick<
  AuthorizeEventOwnerUseCase,
  'execute'
>;

export class ReadF02AuthorizationResourcesUseCase {
  constructor(
    private readonly authorizeEventOwner: ExecuteAuthorizeEventOwner,
    private readonly resources: readonly AuthorizationProbeResource[],
  ) {}

  async execute(
    input: ReadF02AuthorizationResourcesInput,
  ): Promise<ReadF02AuthorizationResourcesOutput> {
    await this.authorizeEventOwner.execute({
      principal: input.principal,
      ownerId: input.principal.id,
    });

    if (!input.eventId) {
      return this.resources
        .filter((resource) => resource.ownerId === input.principal.id)
        .map(toOutput);
    }

    const resource = this.resources.find(
      (candidate) => candidate.id === input.eventId,
    );
    if (!resource || resource.ownerId !== input.principal.id) {
      throw new AuthorizationResourceNotFoundError();
    }

    await this.authorizeEventOwner.execute({
      principal: input.principal,
      ownerId: resource.ownerId,
    });
    return toOutput(resource);
  }
}

function toOutput(
  resource: AuthorizationProbeResource,
): AuthorizationProbeResourceOutput {
  return {
    id: resource.id,
    name: resource.name,
  };
}
