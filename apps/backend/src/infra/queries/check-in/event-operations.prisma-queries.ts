import type {
  Prisma,
  PrismaClient,
} from '../../../../generated/client/client.js';
import type { EventOperationsQueries } from '../../../domain/check-in/event-operations.queries.js';
import { OperationalSnapshot } from '../../../domain/check-in/operational-snapshot.vo.js';

export class EventOperationsPrismaQueries implements EventOperationsQueries {
  constructor(private readonly prisma: PrismaClient) {}

  async isOwned(eventId: string, ownerId: string): Promise<boolean> {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId, ownerId },
      select: { id: true },
    });
    return event !== null;
  }

  async getSnapshot(
    eventId: string,
    ownerId: string,
  ): Promise<OperationalSnapshot | null> {
    return this.getSnapshotWith(this.prisma, eventId, ownerId);
  }

  async getSnapshotWith(
    client: Pick<Prisma.TransactionClient, '$queryRaw'>,
    eventId: string,
    ownerId: string,
  ): Promise<OperationalSnapshot | null> {
    const rows = await client.$queryRaw<
      Array<{
        event_id: string;
        event_status: string;
        confirmed: number;
        pending: number;
        check_ins: number;
        available_seats: number;
        revenue_cents: bigint;
        refunded: number;
        checked_at: Date;
      }>
    >`
      SELECT
        e."id"::text AS event_id,
        e."status" AS event_status,
        COUNT(*) FILTER (WHERE t."status" = 'confirmed')::integer
          AS confirmed,
        COUNT(*) FILTER (WHERE t."status" = 'pending')::integer
          AS pending,
        COUNT(*) FILTER (
          WHERE t."status" = 'confirmed' AND t."checked_in" = true
        )::integer AS check_ins,
        CASE WHEN e."status" = 'cancelled'
          THEN 0
          ELSE GREATEST(e."capacity" - e."occupied_seats", 0)
        END AS available_seats,
        COALESCE(SUM(t."price_cents") FILTER (
          WHERE t."status" = 'confirmed'
        ), 0)::bigint AS revenue_cents,
        COUNT(*) FILTER (WHERE t."status" = 'refunded')::integer
          AS refunded,
        now() AS checked_at
      FROM "events" e
      LEFT JOIN "tickets" t ON t."event_id" = e."id"
      WHERE e."id" = ${eventId}::uuid
        AND e."owner_id" = ${ownerId}::uuid
        AND e."status" <> 'draft'
      GROUP BY
        e."id",
        e."status",
        e."capacity",
        e."occupied_seats"
    `;
    const snapshot = rows[0];
    if (!snapshot) return null;

    return OperationalSnapshot.create({
      eventId: snapshot.event_id,
      eventStatus:
        snapshot.event_status === 'cancelled' ? 'cancelled' : 'published',
      confirmed: snapshot.confirmed,
      pending: snapshot.pending,
      checkIns: snapshot.check_ins,
      availableSeats: snapshot.available_seats,
      revenueCents: Number(snapshot.revenue_cents),
      refunded: snapshot.refunded,
      checkedAt: snapshot.checked_at,
    });
  }
}
