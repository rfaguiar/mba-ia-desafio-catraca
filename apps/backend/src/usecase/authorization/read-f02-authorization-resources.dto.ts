import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';

export type AuthorizationProbeResource = {
  id: string;
  name: string;
  ownerId: string;
};

export type AuthorizationProbeResourceOutput = Pick<
  AuthorizationProbeResource,
  'id' | 'name'
>;

export type ReadF02AuthorizationResourcesInput = {
  principal: ResolveSessionPrincipal;
  eventId?: string;
};

export type ReadF02AuthorizationResourcesOutput =
  | AuthorizationProbeResourceOutput[]
  | AuthorizationProbeResourceOutput;
