type ReserveTicketCommonInput = Readonly<{
  eventId: string;
  cardNumber: string;
}>;

export type ReserveTicketWebInput = ReserveTicketCommonInput &
  Readonly<{
    channel: 'web';
    actorId: string;
    buyerEmail?: never;
  }>;

export type ReserveTicketPartnerInput = ReserveTicketCommonInput &
  Readonly<{
    channel: 'partner';
    buyerEmail: string;
    actorId?: never;
  }>;

export type ReserveTicketInput =
  | ReserveTicketWebInput
  | ReserveTicketPartnerInput;
