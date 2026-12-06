import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';

export type AuthorizeEventMutationInput = {
  principal: ResolveSessionPrincipal | null;
  eventId?: string;
};

export type AuthorizeEventMutationOutput = ResolveSessionPrincipal;
