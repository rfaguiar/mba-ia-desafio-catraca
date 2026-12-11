export type PublicEventSummary = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  priceCents: number;
  availableSeats: number;
};

export type ListPublicEventsOutput = PublicEventSummary[];
