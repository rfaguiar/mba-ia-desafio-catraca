import type { IdentityPrincipal } from './identity-principal.vo.js';
import { EventAccessDeniedError } from './errors.js';

export class EventOwnershipAuthorizer {
  authorize(principal: IdentityPrincipal | null, ownerId: string): void {
    if (
      principal === null ||
      principal.role !== 'organizer' ||
      principal.id !== ownerId
    ) {
      throw new EventAccessDeniedError();
    }
  }
}
