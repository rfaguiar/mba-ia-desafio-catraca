import type {
  LockedPurchaseEvent,
  PaymentJobReservation,
  TicketReservationRepository,
} from '../../../domain/ticket/ticket-reservation.repository.js';

type TicketReservationInMemoryRepositoryOptions = {
  eventId: string;
  capacity: number;
  occupiedSeats?: number;
  priceCents: number;
  status?: string;
};

export class TicketReservationInMemoryRepository
implements TicketReservationRepository {
  private readonly event: LockedPurchaseEvent;
  private occupiedSeats: number;
  private readonly jobs: PaymentJobReservation[] = [];

  constructor(options: TicketReservationInMemoryRepositoryOptions) {
    this.occupiedSeats = options.occupiedSeats ?? 0;
    this.event = Object.freeze({
      eventId: options.eventId,
      status: options.status ?? 'published',
      capacity: options.capacity,
      occupiedSeats: this.occupiedSeats,
      priceCents: options.priceCents,
    });
  }

  get savedJobs(): readonly PaymentJobReservation[] {
    return [...this.jobs];
  }

  async lockEvent(eventId: string): Promise<LockedPurchaseEvent | null> {
    return eventId === this.event.eventId
      ? {
          ...this.event,
          occupiedSeats: this.occupiedSeats,
        }
      : null;
  }

  async countOccupiedTickets(eventId: string): Promise<number> {
    return eventId === this.event.eventId ? this.occupiedSeats : 0;
  }

  async occupySeat(
    eventId: string,
    expectedOccupiedSeats: number,
  ): Promise<boolean> {
    if (
      eventId !== this.event.eventId ||
      this.occupiedSeats !== expectedOccupiedSeats
    ) {
      return false;
    }
    this.occupiedSeats += 1;
    return true;
  }

  async savePaymentJob(job: PaymentJobReservation): Promise<void> {
    this.jobs.push(job);
  }
}
