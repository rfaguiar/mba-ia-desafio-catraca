import { BuyerEmail } from '../../domain/ticket/buyer-email.vo.js';
import { CardNumber } from '../../domain/ticket/card-number.vo.js';
import type {
  ReserveTicketCommand,
} from '../../domain/ticket/ticket.repository.js';
import type { TicketReservationRepository } from '../../domain/ticket/ticket-reservation.repository.js';
import {
  type ReserveTicketInput,
  type ReserveTicketOutput,
  toReserveTicketOutput,
} from './reserve-ticket.dto.js';

export class ReserveTicketUseCase {
  constructor(private readonly tickets: TicketReservationRepository) {}

  async execute(input: ReserveTicketInput): Promise<ReserveTicketOutput> {
    const cardNumber = CardNumber.create(input.cardNumber);
    const command = toReserveTicketCommand(input, cardNumber.suffix);
    const ticket = await this.tickets.reserve(command);
    return toReserveTicketOutput(ticket);
  }
}

function toReserveTicketCommand(
  input: ReserveTicketInput,
  cardSuffix: string,
): ReserveTicketCommand {
  if (input.channel === 'web') {
    return {
      channel: 'web',
      eventId: input.eventId,
      actorId: input.actorId,
      cardSuffix,
    };
  }

  return {
    channel: 'partner',
    eventId: input.eventId,
    buyerEmail: BuyerEmail.create(input.buyerEmail).value,
    cardSuffix,
  };
}
