import type { PrismaClient } from '../../../../generated/client/client.js';
import type {
  ParticipantTicketQueries,
  TicketDetailQueries,
  TicketSummarySnapshot,
} from '../../../domain/ticket/ticket.queries.js';
import { TicketStatus } from '../../../domain/ticket/ticket-status.vo.js';

export class TicketPrismaQueries
implements TicketDetailQueries, ParticipantTicketQueries {
  constructor(private readonly prisma: PrismaClient) {}

  async getById(ticketId: string): Promise<TicketSummarySnapshot | null> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      select: {
        id: true,
        code: true,
        eventId: true,
        status: true,
        checkedIn: true,
        priceCents: true,
        createdAt: true,
      },
    });
    if (!ticket) return null;

    return ticketSummary(ticket);
  }

  async getByIdForParticipant(
    ticketId: string,
    participantId: string,
  ): Promise<TicketSummarySnapshot | null> {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, participantId },
      select: {
        id: true,
        code: true,
        eventId: true,
        status: true,
        checkedIn: true,
        priceCents: true,
        createdAt: true,
      },
    });
    return ticket ? ticketSummary(ticket) : null;
  }
}

function ticketSummary(ticket: {
  id: string;
  code: string;
  eventId: string;
  status: string;
  checkedIn: boolean;
  priceCents: number;
  createdAt: Date;
}): TicketSummarySnapshot {
  return {
      ticketId: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      status: TicketStatus.create(ticket.status).value,
      checkedIn: ticket.checkedIn,
      priceCents: ticket.priceCents,
      createdAt: ticket.createdAt.toISOString(),
  };
}
