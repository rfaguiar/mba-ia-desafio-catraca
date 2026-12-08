import type {
  ParticipantTicketSnapshot,
} from '../../domain/ticket/ticket.queries.js';
import type { IdentityPrincipalSnapshot } from '../../domain/authorization/identity-principal.vo.js';

export type ListParticipantTicketsInput = Readonly<{
  principal: Pick<IdentityPrincipalSnapshot, 'id' | 'role'>;
}>;

export type ListParticipantTicketsOutput = Readonly<{
  tickets: ReadonlyArray<
    Readonly<{
      ticketId: string;
      code: string;
      status: ParticipantTicketSnapshot['status'];
      priceCents: number;
      createdAt: string;
      event: Readonly<{
        id: string;
        name: string;
        startsAt: string;
        location: string;
      }>;
    }>
  >;
}>;

export function toOutput(
  tickets: ReadonlyArray<ParticipantTicketSnapshot>,
): ListParticipantTicketsOutput {
  return {
    tickets: tickets.map((ticket) => ({
      ticketId: ticket.ticketId,
      code: ticket.code,
      status: ticket.status,
      priceCents: ticket.priceCents,
      createdAt: ticket.createdAt,
      event: {
        id: ticket.event.id,
        name: ticket.event.name,
        startsAt: ticket.event.startsAt,
        location: ticket.event.location,
      },
    })),
  };
}
