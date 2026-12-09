import type { ReserveTicketOutput } from '../ticket/reserve-ticket.dto.js';
import type { ReserveTicketUseCase } from '../ticket/reserve-ticket.usecase.js';
import {
  type CreatePartnerPurchaseInput,
  toPartnerReservationInput,
} from './create-partner-purchase.dto.js';

export class CreatePartnerPurchaseUseCase {
  constructor(
    private readonly reserveTicket: Pick<ReserveTicketUseCase, 'execute'>,
  ) {}

  async execute(
    input: CreatePartnerPurchaseInput,
  ): Promise<ReserveTicketOutput> {
    return this.reserveTicket.execute(toPartnerReservationInput(input));
  }
}
