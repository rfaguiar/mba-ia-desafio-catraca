import type { ReserveTicketUseCase } from '../ticket/reserve-ticket.usecase.js';
import {
  type CreatePartnerPurchaseInput,
  type CreatePartnerPurchaseOutput,
  toPartnerPurchaseOutput,
  toPartnerReservationInput,
} from './create-partner-purchase.dto.js';

export class CreatePartnerPurchaseUseCase {
  constructor(
    private readonly reserveTicket: Pick<ReserveTicketUseCase, 'execute'>,
  ) {}

  async execute(
    input: CreatePartnerPurchaseInput,
  ): Promise<CreatePartnerPurchaseOutput> {
    const reservation = await this.reserveTicket
      .execute(toPartnerReservationInput(input));
    return toPartnerPurchaseOutput(reservation);
  }
}
