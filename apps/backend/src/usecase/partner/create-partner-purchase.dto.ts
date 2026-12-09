import { InternalAppError } from '../../domain/_shared/errors.js';
import type { ReserveTicketPartnerInput } from '../../domain/ticket/reserve-ticket.input.js';
import type { ReserveTicketOutput } from '../ticket/reserve-ticket.dto.js';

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

export function toPartnerPurchaseOutput(
  reservation: ReserveTicketOutput,
): CreatePartnerPurchaseOutput {
  if (reservation.status !== 'pending') throw new InternalAppError();
  return {
    ticketId: reservation.ticketId,
    code: reservation.code,
    status: reservation.status,
  };
}
