import type { Ticket } from './ticket.entity.js';

type ReserveTicketCommonCommand = Readonly<{
  eventId: string;
  cardSuffix: string;
}>;

export type ReserveTicketCommand =
  | (ReserveTicketCommonCommand &
      Readonly<{
        channel: 'web';
        actorId: string;
        buyerEmail?: never;
      }>)
  | (ReserveTicketCommonCommand &
      Readonly<{
        channel: 'partner';
        buyerEmail: string;
        actorId?: never;
      }>);

export interface TicketRepository {
  findById(id: string): Promise<Ticket | null>;
  save(ticket: Ticket): Promise<void>;
  delete(id: string): Promise<void>;
}
