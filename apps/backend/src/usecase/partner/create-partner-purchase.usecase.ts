import { PartnerInvalidRequestError } from '../../domain/partner/errors.js';
import {
  InvalidBuyerEmailError,
  InvalidCardError,
} from '../../domain/ticket/errors.js';
import type { ReserveTicketOutput } from '../ticket/reserve-ticket.dto.js';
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
    let reservation: ReserveTicketOutput;
    try {
      reservation = await this.reserveTicket
        .execute(toPartnerReservationInput(input));
    } catch (error) {
      if (
        error instanceof InvalidBuyerEmailError ||
        error instanceof InvalidCardError
      ) {
        throw new PartnerInvalidRequestError();
      }
      throw error;
    }
    return toPartnerPurchaseOutput(reservation);
  }
}
