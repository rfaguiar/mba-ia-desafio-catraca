import type { Ticket } from './ticket.entity.js';
import type { ReserveTicketCommand } from './ticket.repository.js';

export interface TicketReservationRepository {
  reserve(command: ReserveTicketCommand): Promise<Ticket>;
}
