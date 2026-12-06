export type PurchaseEventTermsSnapshot = Readonly<{
  eventId: string;
  status: 'published';
  capacity: number;
  occupiedSeats: number;
  availableSeats: number;
  priceCents: number;
}>;

export interface PurchaseEventTermsQueries {
  getPublishedTerms(
    eventId: string,
  ): Promise<PurchaseEventTermsSnapshot | null>;
}
