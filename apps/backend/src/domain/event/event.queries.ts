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
  cancelledAt: Date | null;
  refundedCount: number;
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

export type CancelledEventOperationalSnapshot = Readonly<{
  eventId: string;
  eventStatus: EventStatusValue;
  cancelledAt: Date | null;
  availableSeats: number;
  revenueCents: number;
  refunded: number;
}>;

export type CancelledEventTicketReadModel = Readonly<{
  belongsToEvent: boolean;
  status: string | null;
  checkedIn: boolean;
}>;

export interface OperationalEventQueries {
  listAvailableForCatalog(): Promise<
    ReadonlyArray<Pick<
      PublicEventReadModel,
      'id' | 'name' | 'startsAt' | 'location' | 'priceCents' | 'availableSeats'
    >>
  >;
  getCancelledOperationalSnapshot(
    eventId: string,
  ): Promise<CancelledEventOperationalSnapshot | null>;
  findCheckInTicket(
    eventId: string,
    code: string,
  ): Promise<CancelledEventTicketReadModel>;
}
