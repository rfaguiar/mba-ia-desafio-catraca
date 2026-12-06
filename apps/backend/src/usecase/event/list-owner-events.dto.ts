import type { OwnedEventReadModel } from '../../domain/event/event.queries.js';
import type { EventStatusValue } from '../../domain/event/event-status.vo.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';

export type ListOwnerEventsInput = {
  principal: ResolveSessionPrincipal | null;
};

export type OwnerEventSummary = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  capacity: number;
  occupiedSeats: number;
  availableSeats: number;
  priceCents: number;
  status: EventStatusValue;
  managementUrl: string;
};

export type ListOwnerEventsOutput = OwnerEventSummary[];

export function toOwnerEventSummary(
  event: OwnedEventReadModel,
): OwnerEventSummary {
  return {
    id: event.id,
    name: event.name,
    startsAt: event.startsAt.toISOString(),
    location: event.location,
    capacity: event.capacity,
    occupiedSeats: event.occupiedSeats,
    availableSeats: event.capacity - event.occupiedSeats,
    priceCents: event.priceCents,
    status: event.status,
    managementUrl: `/organizer/events/${event.id}`,
  };
}
