import type { EventOwnershipAuthorizer } from '../../domain/authorization/event-ownership.gateway.js';
import { IdentityPrincipal } from '../../domain/authorization/identity-principal.vo.js';
import type {
  AuthorizeEventOwnerInput,
  AuthorizeEventOwnerOutput,
} from './authorize-event-owner.dto.js';

export class AuthorizeEventOwnerUseCase {
  constructor(private readonly authorizer: EventOwnershipAuthorizer) {}

  async execute(
    input: AuthorizeEventOwnerInput,
  ): Promise<AuthorizeEventOwnerOutput> {
    const principal = input.principal
      ? IdentityPrincipal.create(input.principal)
      : null;
    this.authorizer.authorize(principal, input.ownerId);
    return { authorized: true };
  }
}
