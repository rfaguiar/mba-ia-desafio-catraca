import type { PartnerEventReadModel } from '../../domain/partner/partner-event.queries.js';

export type ListPartnerEventsOutput = ReadonlyArray<
  Readonly<{
    id: string;
    name: string;
    startsAt: string;
    priceCents: number;
    availableSeats: number;
  }>
>;

export function toPartnerEventOutput(
  event: PartnerEventReadModel,
): ListPartnerEventsOutput[number] {
  return {
    id: event.id,
    name: event.name,
    startsAt: event.startsAt,
    priceCents: event.priceCents,
    availableSeats: event.availableSeats,
  };
}
