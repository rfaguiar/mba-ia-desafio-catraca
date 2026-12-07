import type {
  LockedPurchaseEvent,
  PaymentJobReservation,
  TicketReservationRepository,
} from '../../../domain/ticket/ticket-reservation.repository.js';
import { requirePrismaTransaction } from '../../persistence/prisma-transaction-context.js';

type LockedEventRow = {
  id: string;
  status: string;
  capacity: number;
  occupied_seats: number;
  price_cents: number;
};

type OccupiedCountRow = {
  occupied: number;
};

export class TicketReservationPrismaRepository
implements TicketReservationRepository {
  async lockEvent(eventId: string): Promise<LockedPurchaseEvent | null> {
    const transaction = requirePrismaTransaction();
    const rows = await transaction.$queryRaw<LockedEventRow[]>`
      SELECT
        "id",
        "status",
        "capacity",
        "occupied_seats",
        "price_cents"
      FROM "events"
      WHERE "id" = ${eventId}::uuid
      FOR UPDATE
    `;
    const event = rows[0];
    if (!event) return null;

    return {
      eventId: event.id,
      status: event.status,
      capacity: event.capacity,
      occupiedSeats: event.occupied_seats,
      priceCents: event.price_cents,
    };
  }

  async countOccupiedTickets(eventId: string): Promise<number> {
    const rows = await requirePrismaTransaction().$queryRaw<OccupiedCountRow[]>`
      SELECT count(*)::int AS "occupied"
      FROM "tickets"
      WHERE "event_id" = ${eventId}::uuid
        AND "status" IN ('pending', 'confirmed')
    `;
    return rows[0]?.occupied ?? 0;
  }

  async occupySeat(
    eventId: string,
    expectedOccupiedSeats: number,
  ): Promise<boolean> {
    const result = await requirePrismaTransaction().event.updateMany({
      where: {
        id: eventId,
        status: 'published',
        occupiedSeats: expectedOccupiedSeats,
      },
      data: {
        occupiedSeats: { increment: 1 },
      },
    });
    return result.count === 1;
  }

  async savePaymentJob(job: PaymentJobReservation): Promise<void> {
    await requirePrismaTransaction().foundationJob.create({
      data: {
        kind: 'process_payment',
        ticketId: job.ticketId,
        payload: { cardSuffix: job.cardSuffix },
        availableAt: job.createdAt,
        createdAt: job.createdAt,
      },
    });
  }
}
