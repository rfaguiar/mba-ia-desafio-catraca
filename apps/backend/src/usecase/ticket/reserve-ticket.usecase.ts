import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import { EventOperabilityPolicy } from '../../domain/event/event-operability.policy.js';
import { BuyerEmail } from '../../domain/ticket/buyer-email.vo.js';
import { CardNumber } from '../../domain/ticket/card-number.vo.js';
import {
  EventNotAvailableError,
  ReservationConflictError,
  SoldOutError,
} from '../../domain/ticket/errors.js';
import { Ticket } from '../../domain/ticket/ticket.entity.js';
import type { TicketRepository } from '../../domain/ticket/ticket.repository.js';
import type { TicketReservationRepository } from '../../domain/ticket/ticket-reservation.repository.js';
import {
  type ReserveTicketInput,
  type ReserveTicketOutput,
  toReserveTicketOutput,
} from './reserve-ticket.dto.js';

export class ReserveTicketUseCase {
  constructor(
    private readonly tickets: TicketRepository,
    private readonly reservations: TicketReservationRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute(input: ReserveTicketInput): Promise<ReserveTicketOutput> {
    const cardSuffix = CardNumber.create(input.cardNumber).suffix;
    const identity =
      input.channel === 'partner'
        ? BuyerEmail.create(input.buyerEmail).value
        : undefined;

    const ticket = await this.reserveWithConflictRetry(
      input,
      identity,
      cardSuffix,
    );

    return toReserveTicketOutput(ticket);
  }

  private async reserveWithConflictRetry(
    input: ReserveTicketInput,
    identity: string | undefined,
    cardSuffix: string,
  ): Promise<Ticket> {
    const attempts = 3;
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        return await this.reserve(input, identity, cardSuffix);
      } catch (error) {
        if (
          !(error instanceof ReservationConflictError) ||
          attempt === attempts
        ) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }
    throw new ReservationConflictError();
  }

  private async reserve(
    input: ReserveTicketInput,
    identity: string | undefined,
    cardSuffix: string,
  ): Promise<Ticket> {
    return this.unitOfWork.run(async () => {
      const event = await this.reservations.lockEvent(input.eventId);
      if (!event || !EventOperabilityPolicy.canSell(event.status)) {
        throw new EventNotAvailableError();
      }

      const occupied = await this.reservations.countOccupiedTickets(
        event.eventId,
      );
      if (occupied !== event.occupiedSeats) {
        throw new ReservationConflictError();
      }
      if (occupied >= event.capacity) throw new SoldOutError();

      const reserved = await this.reservations.occupySeat(
        event.eventId,
        occupied,
      );
      if (!reserved) throw new ReservationConflictError();

      const ticket = Ticket.create({
        eventId: event.eventId,
        channel: input.channel,
        participantId: input.channel === 'web' ? input.actorId : undefined,
        buyerEmail: identity,
        priceCents: event.priceCents,
        now: new Date(),
      });
      await this.tickets.save(ticket);
      await this.reservations.savePaymentJob({
        ticketId: ticket.id,
        cardSuffix,
        createdAt: ticket.createdAt,
      });
      return ticket;
    });
  }
}
