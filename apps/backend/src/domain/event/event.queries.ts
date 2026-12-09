import type { EventStatusValue } from './event-status.vo.js';

export type OwnedEventReadModel = {
  id: string;
  ownerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  occupiedSeats: number;
  priceCents: number;
  status: EventStatusValue;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicEventReadModel = {
  id: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  occupiedSeats: number;
  availableSeats: number;
  priceCents: number;
};

export interface EventQueries {
  listOwned(ownerId: string): Promise<OwnedEventReadModel[]>;
  getOwned(
    eventId: string,
    ownerId: string,
  ): Promise<OwnedEventReadModel | null>;
  listPublished(): Promise<PublicEventReadModel[]>;
}
