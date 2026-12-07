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
  reserve(command: ReserveTicketCommand): Promise<Ticket>;
}
