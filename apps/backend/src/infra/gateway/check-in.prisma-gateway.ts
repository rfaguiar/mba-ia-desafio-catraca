import type { PrismaClient } from '../../../generated/client/client.js';
import type {
  AtomicCheckInInput,
  AtomicCheckInResult,
  CheckInGateway,
} from '../../domain/check-in/check-in.gateway.js';
import { TicketInvalidForEventError } from '../../domain/check-in/errors.js';
import { InternalAppError } from '../../domain/_shared/errors.js';

export class CheckInPrismaGateway implements CheckInGateway {
  constructor(private readonly prisma: PrismaClient) {}

  async checkIn(input: AtomicCheckInInput): Promise<AtomicCheckInResult> {
    return this.prisma.$transaction(async (transaction) => {
      const ticket = await transaction.ticket.findUnique({
        where: { code: input.code },
        select: {
          id: true,
          eventId: true,
          status: true,
          checkedIn: true,
        },
      });
      if (ticket === null || ticket.eventId !== input.eventId) {
        throw new TicketInvalidForEventError();
      }

      throw new InternalAppError('Check-in persistence is not implemented yet');
    });
  }
}
