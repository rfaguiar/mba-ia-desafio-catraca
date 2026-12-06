import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import type { OwnerEventSummary } from './list-owner-events.dto.js';

export type GetOwnerEventInput = {
  principal: ResolveSessionPrincipal | null;
  eventId: string;
};

export type GetOwnerEventOutput = OwnerEventSummary;
