import type { Ticket } from '../../../domain/ticket/ticket.entity.js';
import type { TicketRepository } from '../../../domain/ticket/ticket.repository.js';

export class TicketInMemoryRepository implements TicketRepository {
  private readonly tickets = new Map<string, Ticket>();
  private readonly occupiedSeats = new Map<string, number>();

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
    if (declined && ticket) {
      const occupied = this.occupiedSeats.get(ticket.eventId);
      if (occupied !== undefined && occupied > 0) {
        this.occupiedSeats.set(ticket.eventId, occupied - 1);
      }
    }
    return declined;
  }

  registerOccupiedSeats(eventId: string, occupiedSeats: number): void {
    if (!this.occupiedSeats.has(eventId)) {
      this.occupiedSeats.set(eventId, occupiedSeats);
    }
  }

  getOccupiedSeats(eventId: string): number {
    const occupiedSeats = this.occupiedSeats.get(eventId);
    if (occupiedSeats === undefined) {
      throw new Error(`In-memory occupancy is not registered: ${eventId}`);
    }
    return occupiedSeats;
  }

  occupySeat(eventId: string, expectedOccupiedSeats: number): boolean {
    if (this.getOccupiedSeats(eventId) !== expectedOccupiedSeats) {
      return false;
    }
    this.occupiedSeats.set(eventId, expectedOccupiedSeats + 1);
    return true;
  }
}
