import type {
  Prisma,
  PrismaClient,
} from '../../../../generated/client/client.js';
import type { Ticket } from '../../../domain/ticket/ticket.entity.js';
import type { TicketRepository } from '../../../domain/ticket/ticket.repository.js';
import {
  activePrismaClient,
  activePrismaTransaction,
} from '../../persistence/prisma-transaction-context.js';
import { TicketMapper } from './ticket.mapper.js';

export class TicketPrismaRepository implements TicketRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Ticket | null> {
    const row = await activePrismaClient(this.prisma).ticket.findUnique({
      where: { id },
    });
    return row ? TicketMapper.toDomain(row) : null;
  }

  async save(ticket: Ticket): Promise<void> {
    const data = TicketMapper.toPersistence(ticket);
    await activePrismaClient(this.prisma).ticket.upsert({
      where: { id: ticket.id },
      create: data,
      update: data,
    });
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).ticket.deleteMany({ where: { id } });
  }

  async confirmPending(id: string, decidedAt: Date): Promise<boolean> {
    const client = activePrismaClient(this.prisma);
    const row = await client.ticket.findUnique({ where: { id } });
    if (!row) return false;

    const ticket = TicketMapper.toDomain(row);
    if (!ticket.confirm(decidedAt)) return false;

    const result = await client.ticket.updateMany({
      where: {
        id,
        status: 'pending',
      },
      data: TicketMapper.toPersistence(ticket),
    });
    return result.count === 1;
  }

  async declinePending(id: string, decidedAt: Date): Promise<boolean> {
    const activeTransaction = activePrismaTransaction();
    if (activeTransaction) {
      return this.declinePendingWithin(activeTransaction, id, decidedAt);
    }

    return this.prisma.$transaction((transaction) =>
      this.declinePendingWithin(transaction, id, decidedAt));
  }

  private async declinePendingWithin(
    transaction: Prisma.TransactionClient,
    id: string,
    decidedAt: Date,
  ): Promise<boolean> {
    const row = await transaction.ticket.findUnique({ where: { id } });
    if (!row) return false;

    const ticket = TicketMapper.toDomain(row);
    if (!ticket.decline(decidedAt)) return false;

    const transition = await transaction.ticket.updateMany({
      where: {
        id,
        status: 'pending',
      },
      data: TicketMapper.toPersistence(ticket),
    });
    if (transition.count !== 1) return false;

    const release = await transaction.event.updateMany({
      where: {
        id: ticket.eventId,
        occupiedSeats: { gt: 0 },
      },
      data: {
        occupiedSeats: { decrement: 1 },
      },
    });
    if (release.count !== 1) {
      throw new Error('Payment refusal could not release an occupied seat');
    }

    return true;
  }
}
