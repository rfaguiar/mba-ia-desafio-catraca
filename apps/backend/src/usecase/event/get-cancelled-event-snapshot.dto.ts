import type {
  CancelledEventOperationalSnapshot,
} from '../../domain/event/event.queries.js';

export type GetCancelledEventSnapshotOutput = Readonly<{
  eventId: string;
  eventStatus: 'cancelled';
  cancelledAt: string | null;
  availableSeats: 0;
  revenueCents: 0;
  refunded: number;
}>;

export function toCancelledEventSnapshotOutput(
  snapshot: CancelledEventOperationalSnapshot,
): GetCancelledEventSnapshotOutput {
  if (snapshot.eventStatus !== 'cancelled') {
    throw new Error('Expected a cancelled event snapshot');
  }
  return {
    eventId: snapshot.eventId,
    eventStatus: 'cancelled',
    cancelledAt: snapshot.cancelledAt?.toISOString() ?? null,
    availableSeats: 0,
    revenueCents: 0,
    refunded: snapshot.refunded,
  };
}
