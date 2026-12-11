import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../generated/client/client.js';

export type EventFactoryInput = {
  ownerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  occupiedSeats?: number;
  priceCents: number;
  status?: 'draft' | 'published' | 'cancelled';
};

export function createEventFactory(prisma: PrismaClient) {
  return async function createEvent(input: EventFactoryInput) {
    const status = input.status ?? 'draft';
    const cancelledAt = status === 'cancelled' ? new Date() : null;
    return prisma.event.create({
      data: {
        id: randomUUID(),
        ownerId: input.ownerId,
        name: input.name,
        startsAt: input.startsAt,
        location: input.location,
        capacity: input.capacity,
        occupiedSeats: status === 'cancelled'
          ? 0
          : input.occupiedSeats ?? 0,
        priceCents: input.priceCents,
        status,
        cancelledAt,
        cancelledById: cancelledAt ? input.ownerId : null,
      },
    });
  };
}
