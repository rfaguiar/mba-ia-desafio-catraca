import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../generated/client/client.js';

type CreatePartnerEventInput = Readonly<{
  handle: string;
  capacity: number;
  occupiedSeats?: number;
  status: 'draft' | 'published' | 'cancelled';
}>;

type CreatePartnerTicketInput = Readonly<{
  handle: string;
  eventId: string;
  channel: 'web' | 'partner';
  status: 'pending' | 'confirmed';
}>;

export function createPartnerFactory(prisma: PrismaClient) {
  const eventIds = new Set<string>();
  const ticketIds = new Set<string>();
  const originalOccupiedSeats = new Map<string, number>();

  return {
    async createEvent(input: CreatePartnerEventInput) {
      const owner = await prisma.user.findUniqueOrThrow({
        where: { email: 'organizer-a@catraca.local' },
      });
      const id = randomUUID();
      const event = await prisma.event.create({
        data: {
          id,
          ownerId: owner.id,
          name: input.handle,
          startsAt: new Date(Date.now() + 86_400_000),
          location: `F06 factory - ${input.handle}`,
          capacity: input.capacity,
          occupiedSeats: input.occupiedSeats ?? 0,
          priceCents: 10_000,
          status: input.status,
        },
      });
      eventIds.add(id);
      return event;
    },

    async createTicket(input: CreatePartnerTicketInput) {
      const participant =
        input.channel === 'web'
          ? await prisma.user.findUniqueOrThrow({
              where: { email: 'participant@catraca.local' },
            })
          : null;
      const id = randomUUID();
      if (!eventIds.has(input.eventId)) {
        const event = await prisma.event.findUniqueOrThrow({
          where: { id: input.eventId },
          select: { occupiedSeats: true },
        });
        originalOccupiedSeats.set(
          input.eventId,
          originalOccupiedSeats.get(input.eventId) ?? event.occupiedSeats,
        );
      }
      const ticket = await prisma.$transaction(async (transaction) => {
        const created = await transaction.ticket.create({
          data: {
            id,
            eventId: input.eventId,
            channel: input.channel,
            participantId: participant?.id ?? null,
            buyerEmail:
              input.channel === 'partner'
                ? `${input.handle}@example.com`
                : null,
            priceCents: 10_000,
            code: `F06-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`,
            status: input.status,
            checkedIn: false,
            ...(input.channel === 'partner' && input.status === 'pending'
              ? {
                  paymentJobs: {
                    create: {
                      kind: 'process_payment',
                      payload: { cardSuffix: '0004' },
                      status: 'pending',
                      availableAt: new Date('9999-12-31T00:00:00.000Z'),
                    },
                  },
                }
              : {}),
          },
        });
        await transaction.event.update({
          where: { id: input.eventId },
          data: { occupiedSeats: { increment: 1 } },
        });
        return created;
      });
      ticketIds.add(id);
      return ticket;
    },

    async cleanup(): Promise<void> {
      await prisma.foundationJob.deleteMany({
        where: { ticketId: { in: [...ticketIds] } },
      });
      await prisma.ticket.deleteMany({
        where: { id: { in: [...ticketIds] } },
      });
      for (const [eventId, occupiedSeats] of originalOccupiedSeats) {
        await prisma.event.update({
          where: { id: eventId },
          data: { occupiedSeats },
        });
      }
      await prisma.event.deleteMany({
        where: { id: { in: [...eventIds] } },
      });
      ticketIds.clear();
      eventIds.clear();
      originalOccupiedSeats.clear();
    },
  };
}
