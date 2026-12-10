import type { EventCancellationSnapshot } from '../../domain/event/event-cancellation.vo.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';

export type CancelEventInput = {
  principal: ResolveSessionPrincipal | null;
  eventId: string;
  confirmed: boolean;
};

export type CancelEventOutput = {
  eventId: string;
  status: 'cancelled';
  cancelledAt: string;
  refundedCount: number;
  cancelledCount: number;
  availableSeats: 0;
  revenueCents: 0;
  idempotent: boolean;
};

export function toCancelEventOutput(
  snapshot: EventCancellationSnapshot,
): CancelEventOutput {
  return {
    eventId: snapshot.eventId,
    status: snapshot.status,
    cancelledAt: snapshot.cancelledAt.toISOString(),
    refundedCount: snapshot.refundedCount,
    cancelledCount: snapshot.cancelledCount,
    availableSeats: snapshot.availableSeats,
    revenueCents: snapshot.revenueCents,
    idempotent: snapshot.idempotent,
  };
}
