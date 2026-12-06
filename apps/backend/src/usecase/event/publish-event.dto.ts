import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import type { CreateEventOutput } from './create-event.dto.js';

export type PublishEventInput = {
  principal: ResolveSessionPrincipal | null;
  eventId: string;
};

export type PublishEventOutput = CreateEventOutput;
