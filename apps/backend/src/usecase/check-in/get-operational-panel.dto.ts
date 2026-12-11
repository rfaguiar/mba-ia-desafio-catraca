import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import type { OperationalSnapshot } from '../../domain/check-in/operational-snapshot.vo.js';

export type GetOperationalPanelInput = {
  principal: ResolveSessionPrincipal | null;
  eventId: string;
};

export type OperationalPanelOutput = {
  eventId: string;
  eventStatus: 'published' | 'cancelled';
  confirmed: number;
  pending: number;
  checkIns: number;
  availableSeats: number;
  revenueCents: number;
  refunded: number;
  checkedAt: string;
};

export function toOperationalPanelOutput(
  snapshot: OperationalSnapshot,
): OperationalPanelOutput {
  return {
    eventId: snapshot.eventId,
    eventStatus: snapshot.eventStatus,
    confirmed: snapshot.confirmed,
    pending: snapshot.pending,
    checkIns: snapshot.checkIns,
    availableSeats: snapshot.availableSeats,
    revenueCents: snapshot.revenueCents,
    refunded: snapshot.refunded,
    checkedAt: snapshot.checkedAt.toISOString(),
  };
}
