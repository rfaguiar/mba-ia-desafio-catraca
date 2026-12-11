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
  cancelledAt: string | null;
  refundedCount: number;
  isEditable: boolean;
  isPublishable: boolean;
  canSell: boolean;
  canCheckIn: boolean;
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
    availableSeats: event.status === 'cancelled'
      ? 0
      : event.capacity - event.occupiedSeats,
    priceCents: event.priceCents,
    status: event.status,
    cancelledAt: event.cancelledAt?.toISOString() ?? null,
    refundedCount: event.refundedCount,
    isEditable: event.status !== 'cancelled',
    isPublishable: event.status === 'draft',
    canSell: event.status === 'published',
    canCheckIn: event.status === 'published',
    managementUrl: `/organizer/events/${event.id}`,
  };
}
