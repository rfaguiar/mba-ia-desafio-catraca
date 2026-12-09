export type PartnerEventReadModel = Readonly<{
  id: string;
  name: string;
  startsAt: string;
  priceCents: number;
  availableSeats: number;
}>;

export interface PartnerEventQueries {
  listPublished(): Promise<ReadonlyArray<PartnerEventReadModel>>;
}
