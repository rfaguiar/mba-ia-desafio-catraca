import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import type { CreateEventOutput } from './create-event.dto.js';

export type UpdateEventInput = {
  principal: ResolveSessionPrincipal | null;
  eventId: string;
  name?: string;
  startsAt?: string;
  location?: string;
  capacity?: number;
  priceCents?: number;
};

export type UpdateEventOutput = CreateEventOutput;
