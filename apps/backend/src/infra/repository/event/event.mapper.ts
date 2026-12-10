import { Event } from '../../../domain/event/event.entity.js';

type EventRow = {
  id: string;
  ownerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  occupiedSeats: number;
  priceCents: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  cancelledAt: Date | null;
};

export function toDomain(row: EventRow): Event {
  return Event.restore({
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    startsAt: row.startsAt,
    location: row.location,
    capacity: row.capacity,
    occupiedSeats: row.occupiedSeats,
    priceCents: row.priceCents,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    cancelledAt: row.cancelledAt,
  });
}

export function toPersistence(event: Event): EventRow {
  return {
    id: event.id,
    ownerId: event.ownerId,
    name: event.name,
    startsAt: event.startsAt,
    location: event.location,
    capacity: event.capacity,
    occupiedSeats: event.occupiedSeats,
    priceCents: event.priceCents,
    status: event.status,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
    cancelledAt: event.cancelledAt,
  };
}
