import type {
  LockedPurchaseEvent,
  PaymentJobReservation,
  TicketReservationRepository,
} from '../../../domain/ticket/ticket-reservation.repository.js';
import type { TicketInMemoryRepository } from './ticket.in-memory-repository.js';

type TicketReservationInMemoryRepositoryOptions = {
  eventId: string;
  capacity: number;
  occupiedSeats?: number;
  priceCents: number;
  status?: string;
  tickets: TicketInMemoryRepository;
};

export class TicketReservationInMemoryRepository
implements TicketReservationRepository {
  private readonly event: LockedPurchaseEvent;
  private readonly tickets: TicketInMemoryRepository;
  private readonly jobs: PaymentJobReservation[] = [];

  constructor(options: TicketReservationInMemoryRepositoryOptions) {
    this.tickets = options.tickets;
    this.tickets.registerOccupiedSeats(
      options.eventId,
      options.occupiedSeats ?? 0,
    );
    this.event = Object.freeze({
      eventId: options.eventId,
      status: options.status ?? 'published',
      capacity: options.capacity,
      occupiedSeats: this.tickets.getOccupiedSeats(options.eventId),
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
          occupiedSeats: this.tickets.getOccupiedSeats(eventId),
        }
      : null;
  }

  async countOccupiedTickets(eventId: string): Promise<number> {
    return this.tickets.savedTickets.filter(
      (ticket) =>
        ticket.eventId === eventId &&
        (ticket.status === 'pending' || ticket.status === 'confirmed'),
    ).length;
  }

  async occupySeat(
    eventId: string,
    expectedOccupiedSeats: number,
  ): Promise<boolean> {
    if (eventId !== this.event.eventId) {
      return false;
    }
    return this.tickets.occupySeat(eventId, expectedOccupiedSeats);
  }

  async savePaymentJob(job: PaymentJobReservation): Promise<void> {
    this.jobs.push(job);
  }
}
