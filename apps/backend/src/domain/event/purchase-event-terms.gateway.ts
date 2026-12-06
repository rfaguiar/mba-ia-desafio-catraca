export type PurchaseEventTermsSnapshot = Readonly<{
  eventId: string;
  status: 'published';
  capacity: number;
  occupiedSeats: number;
  availableSeats: number;
  priceCents: number;
}>;

export interface PurchaseEventTermsGateway {
  findPublished(eventId: string): Promise<PurchaseEventTermsSnapshot | null>;
}
