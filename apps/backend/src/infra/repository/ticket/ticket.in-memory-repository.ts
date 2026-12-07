import { Ticket } from '../../../domain/ticket/ticket.entity.js';
import type {
  ReserveTicketCommand,
  TicketRepository,
} from '../../../domain/ticket/ticket.repository.js';
import type { TicketReservationRepository } from '../../../domain/ticket/ticket-reservation.repository.js';

type TicketInMemoryRepositoryOptions = {
  priceCents: number;
  clock: () => Date;
};

export class TicketInMemoryRepository
implements TicketRepository, TicketReservationRepository {
  private readonly tickets = new Map<string, Ticket>();
  private readonly commands: ReserveTicketCommand[] = [];

  constructor(private readonly options: TicketInMemoryRepositoryOptions) {}

  get reservedCommands(): readonly ReserveTicketCommand[] {
    return [...this.commands];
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

  async reserve(command: ReserveTicketCommand): Promise<Ticket> {
    const ticket = Ticket.create({
      eventId: command.eventId,
      channel: command.channel,
      participantId:
        command.channel === 'web' ? command.actorId : undefined,
      buyerEmail:
        command.channel === 'partner' ? command.buyerEmail : undefined,
      priceCents: this.options.priceCents,
      now: this.options.clock(),
    });
    this.commands.push(command);
    this.tickets.set(ticket.id, ticket);
    return ticket;
  }
}
