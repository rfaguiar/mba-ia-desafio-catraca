import type { ReserveTicketPartnerInput } from '../../domain/ticket/reserve-ticket.input.js';

export type CreatePartnerPurchaseInput = Readonly<{
  eventId: string;
  buyerEmail: string;
  cardNumber: string;
}>;

export type CreatePartnerPurchaseOutput = Readonly<{
  ticketId: string;
  code: string;
  status: 'pending';
}>;

export function toPartnerReservationInput(
  input: CreatePartnerPurchaseInput,
): ReserveTicketPartnerInput {
  return {
    eventId: input.eventId,
    channel: 'partner',
    buyerEmail: input.buyerEmail,
    cardNumber: input.cardNumber,
  };
}
