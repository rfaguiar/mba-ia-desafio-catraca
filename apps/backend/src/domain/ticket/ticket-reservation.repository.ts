export type LockedPurchaseEvent = Readonly<{
  eventId: string;
  status: string;
  capacity: number;
  occupiedSeats: number;
  priceCents: number;
}>;

export type PaymentJobReservation = Readonly<{
  ticketId: string;
  cardSuffix: string;
  createdAt: Date;
}>;

export interface TicketReservationRepository {
  lockEvent(eventId: string): Promise<LockedPurchaseEvent | null>;
  countOccupiedTickets(eventId: string): Promise<number>;
  occupySeat(eventId: string, expectedOccupiedSeats: number): Promise<boolean>;
  savePaymentJob(job: PaymentJobReservation): Promise<void>;
}
