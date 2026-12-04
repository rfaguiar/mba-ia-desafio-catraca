import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';

export type AuthorizeEventOwnerInput = {
  principal: ResolveSessionPrincipal | null;
  ownerId: string;
};

export type AuthorizeEventOwnerOutput = {
  authorized: true;
};
