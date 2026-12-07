import type { Ticket } from '../../../domain/ticket/ticket.entity.js';

type TicketPersistence = {
  id: string;
  eventId: string;
  participantId: string | null;
  channel: 'web' | 'partner';
  buyerEmail: string | null;
  priceCents: number;
  code: string;
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'refunded';
  checkedIn: boolean;
  checkedInAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toPersistence(ticket: Ticket): TicketPersistence {
  return {
    id: ticket.id,
    eventId: ticket.eventId,
    participantId: ticket.participantId,
    channel: ticket.channel,
    buyerEmail: ticket.buyerEmail,
    priceCents: ticket.priceCents,
    code: ticket.code,
    status: ticket.status,
    checkedIn: ticket.checkedIn,
    checkedInAt: ticket.checkedInAt,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}
