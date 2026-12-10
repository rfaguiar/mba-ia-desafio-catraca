export type OperationalPanel = {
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
