import type { Ticket } from './ticket.entity.js';

export interface TicketRepository {
  findById(id: string): Promise<Ticket | null>;
  save(ticket: Ticket): Promise<void>;
  delete(id: string): Promise<void>;
  confirmPending(id: string, decidedAt: Date): Promise<boolean>;
  declinePending(id: string, decidedAt: Date): Promise<boolean>;
}
