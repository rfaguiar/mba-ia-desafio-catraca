import type { Ticket } from '../../../domain/ticket/ticket.entity.js';
import type { TicketRepository } from '../../../domain/ticket/ticket.repository.js';

export class TicketInMemoryRepository implements TicketRepository {
  private readonly tickets = new Map<string, Ticket>();
  private seatReleaseObserver: ((eventId: string) => void) | null = null;

  get savedTickets(): readonly Ticket[] {
    return [...this.tickets.values()];
  }

  async findById(id: string): Promise<Ticket | null> {
    return this.tickets.get(id) ?? null;
  }

  async save(ticket: Ticket): Promise<void> {
    this.tickets.set(ticket.id, ticket);
  }

  async delete(id: string): Promise<void> {
    this.tickets.delete(id);
  }

  async confirmPending(id: string, decidedAt: Date): Promise<boolean> {
    const ticket = this.tickets.get(id);
    return ticket?.confirm(decidedAt) ?? false;
  }

  async declinePending(id: string, decidedAt: Date): Promise<boolean> {
    const ticket = this.tickets.get(id);
    const declined = ticket?.decline(decidedAt) ?? false;
    if (declined && this.seatReleaseObserver && ticket) {
      this.seatReleaseObserver(ticket.eventId);
    }
    return declined;
  }

  observeSeatReleases(observer: (eventId: string) => void): void {
    this.seatReleaseObserver = observer;
  }
}
