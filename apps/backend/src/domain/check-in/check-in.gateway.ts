import type { OperationalSnapshot } from './operational-snapshot.vo.js';

export type AtomicCheckInInput = {
  eventId: string;
  ownerId: string;
  code: string;
};

export type CheckedInTicket = {
  ticketId: string;
  eventId: string;
  code: string;
  status: 'confirmed';
  checkedIn: true;
  checkedInAt: Date;
};

export type AtomicCheckInResult = {
  ticket: CheckedInTicket;
  dashboard: OperationalSnapshot;
};

export interface CheckInGateway {
  checkIn(input: AtomicCheckInInput): Promise<AtomicCheckInResult>;
}
