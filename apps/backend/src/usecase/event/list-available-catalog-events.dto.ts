import type { PublicEventReadModel } from '../../domain/event/event.queries.js';

export type AvailableCatalogEventOutput = Readonly<{
  id: string;
  name: string;
  startsAt: string;
  location: string;
  priceCents: number;
  availableSeats: number;
}>;

export function toAvailableCatalogEventOutput(
  event: Pick<
    PublicEventReadModel,
    'id' | 'name' | 'startsAt' | 'location' | 'priceCents' | 'availableSeats'
  >,
): AvailableCatalogEventOutput {
  return {
    id: event.id,
    name: event.name,
    startsAt: event.startsAt.toISOString(),
    location: event.location,
    priceCents: event.priceCents,
    availableSeats: event.availableSeats,
  };
}
