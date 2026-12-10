import { PartnerInvalidRequestError } from '../../domain/partner/errors.js';
import {
  InvalidBuyerEmailError,
  InvalidCardError,
} from '../../domain/ticket/errors.js';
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
    try {
      const reservation = await this.reserveTicket
        .execute(toPartnerReservationInput(input));
      return toPartnerPurchaseOutput(reservation);
    } catch (error) {
      if (
        error instanceof InvalidBuyerEmailError ||
        error instanceof InvalidCardError
      ) {
        throw new PartnerInvalidRequestError();
      }
      throw error;
    }
  }
}
