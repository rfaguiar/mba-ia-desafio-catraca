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
    return prisma.event.create({
      data: {
        id: randomUUID(),
        ownerId: input.ownerId,
        name: input.name,
        startsAt: input.startsAt,
        location: input.location,
        capacity: input.capacity,
        occupiedSeats: input.occupiedSeats ?? 0,
        priceCents: input.priceCents,
        status: input.status ?? 'draft',
      },
    });
  };
}
