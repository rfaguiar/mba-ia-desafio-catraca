import type { Event } from '../../domain/event/event.entity.js';
import type { EventStatusValue } from '../../domain/event/event-status.vo.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';

export type CreateEventInput = {
  principal: ResolveSessionPrincipal | null;
  name: string;
  startsAt: string;
  location: string;
  capacity: number;
  priceCents: number;
};

export type CreateEventOutput = {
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

export function toOutput(event: Event): CreateEventOutput {
  return {
    id: event.id,
    name: event.name,
    startsAt: event.startsAt.toISOString(),
    location: event.location,
    capacity: event.capacity,
    occupiedSeats: event.occupiedSeats,
    availableSeats: event.availableSeats,
    priceCents: event.priceCents,
    status: event.status,
    managementUrl: `/organizer/events/${event.id}`,
  };
}
