import type { PublicEventReadModel } from '../../domain/event/event.queries.js';

export type PublicEventSummary = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  priceCents: number;
  availableSeats: number;
};

export type ListPublicEventsOutput = PublicEventSummary[];

export function toPublicEventSummary(
  event: PublicEventReadModel,
): PublicEventSummary {
  return {
    id: event.id,
    name: event.name,
    startsAt: event.startsAt.toISOString(),
    location: event.location,
    priceCents: event.priceCents,
    availableSeats: event.capacity - event.occupiedSeats,
  };
}
