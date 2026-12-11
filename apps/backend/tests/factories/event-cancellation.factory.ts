import { randomUUID } from 'node:crypto';
import type {
  Prisma,
  PrismaClient,
} from '../../generated/client/client.js';

type EventStatus = 'draft' | 'published' | 'cancelled';
type TicketStatus =
  | 'pending'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'refunded';

type ScenarioInput = Readonly<{
  handle: string;
  ownerEmail?: string;
  eventStatus: EventStatus;
  tickets: ReadonlyArray<{
    handle: string;
    status: TicketStatus;
    checkedIn?: boolean;
    priceCents?: number;
    participantEmail?: string;
  }>;
  createCancellationEvent?: boolean;
}>;

export function createEventCancellationFactory(prisma: PrismaClient) {
  const eventIds = new Set<string>();
  const ticketIds = new Set<string>();

  return {
    async createScenario(input: ScenarioInput) {
      const owner = await prisma.user.findUniqueOrThrow({
        where: {
          email: input.ownerEmail ?? 'organizer-a@catraca.local',
        },
      });
      const eventId = randomUUID();
      const cancelledAt =
        input.eventStatus === 'cancelled' ? new Date() : null;
      const event = await prisma.event.create({
        data: {
          id: eventId,
          ownerId: owner.id,
          name: input.handle,
          startsAt: new Date(Date.now() + 86_400_000),
          location: `F08 factory - ${input.handle}`,
          capacity: Math.max(10, input.tickets.length),
          occupiedSeats:
            input.eventStatus === 'cancelled'
              ? 0
              : countOccupiedTickets(input.tickets),
          priceCents: 10_000,
          status: input.eventStatus,
          cancelledAt,
          cancelledById: cancelledAt ? owner.id : null,
        },
      });
      eventIds.add(eventId);

      const tickets = [];
      for (const ticketInput of input.tickets) {
        const participant = ticketInput.participantEmail
          ? await prisma.user.findUniqueOrThrow({
              where: { email: ticketInput.participantEmail },
            })
          : null;
        const ticketId = randomUUID();
        const completedAt =
          ticketInput.status === 'pending' ? null : new Date();
        const ticket = await prisma.ticket.create({
          data: {
            id: ticketId,
            eventId,
            participantId: participant?.id ?? null,
            channel: participant ? 'web' : 'partner',
            buyerEmail: participant
              ? null
              : `${ticketInput.handle}-${randomUUID()}@example.com`,
            priceCents: ticketInput.priceCents ?? 10_000,
            code: `F08-${randomUUID().replaceAll('-', '').slice(0, 18).toUpperCase()}`,
            status: ticketInput.status,
            checkedIn: ticketInput.checkedIn ?? false,
            checkedInAt:
              ticketInput.checkedIn === true ? new Date() : null,
            paymentJobs: {
              create: {
                kind: 'process_payment',
                payload: { cardSuffix: '0003' },
                status:
                  ticketInput.status === 'pending'
                    ? 'pending'
                    : 'completed',
                availableAt:
                  ticketInput.status === 'pending'
                    ? new Date('9999-12-31T00:00:00.000Z')
                    : new Date(),
                gatewayCompletedAt: completedAt,
                completedAt,
              },
            },
          },
        });
        tickets.push(ticket);
        ticketIds.add(ticketId);
      }

      let cancellationEvent = null;
      if (input.createCancellationEvent) {
        if (!cancelledAt) {
          throw new Error(
            'Cancellation event requires an event with cancelled status',
          );
        }
        const cancellationEventId = randomUUID();
        cancellationEvent =
          await prisma.eventCancellationEvent.create({
            data: {
              id: cancellationEventId,
              eventId,
              actorId: owner.id,
              cancelledAt,
              refundedCount: tickets.filter(
                ({ status }) => status === 'refunded',
              ).length,
              cancelledCount: tickets.filter(
                ({ status }) => status === 'cancelled',
              ).length,
            },
          });
      }

      return { owner, event, tickets, cancellationEvent };
    },

    async cleanup(): Promise<void> {
      const ids = {
        tickets: [...ticketIds],
        events: [...eventIds],
      };
      await prisma.$transaction(async (transaction) => {
        await disableCancellationEventTrigger(transaction);
        try {
          await transaction.eventCancellationEvent.deleteMany({
            where: { eventId: { in: ids.events } },
          });
        } finally {
          await enableCancellationEventTrigger(transaction);
        }
        await transaction.foundationJob.deleteMany({
          where: {
            OR: [
              { ticketId: { in: ids.tickets } },
              { ticket: { eventId: { in: ids.events } } },
            ],
          },
        });
        await transaction.ticket.deleteMany({
          where: {
            OR: [
              { id: { in: ids.tickets } },
              { eventId: { in: ids.events } },
            ],
          },
        });
        await transaction.event.deleteMany({
          where: { id: { in: ids.events } },
        });
      });
      ticketIds.clear();
      eventIds.clear();
    },
  };
}

function countOccupiedTickets(
  tickets: ScenarioInput['tickets'],
): number {
  return tickets.filter(
    ({ status }) => status === 'pending' || status === 'confirmed',
  ).length;
}

async function disableCancellationEventTrigger(
  transaction: Prisma.TransactionClient,
): Promise<void> {
  await transaction.$executeRawUnsafe(
    'ALTER TABLE "event_cancellation_events" DISABLE TRIGGER "trg_event_cancellation_events_append_only"',
  );
}

async function enableCancellationEventTrigger(
  transaction: Prisma.TransactionClient,
): Promise<void> {
  await transaction.$executeRawUnsafe(
    'ALTER TABLE "event_cancellation_events" ENABLE TRIGGER "trg_event_cancellation_events_append_only"',
  );
}
