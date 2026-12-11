import {
  InvalidTicketStatusError,
  TicketNotOperableError,
} from './errors.js';

export const ticketStatuses = [
  'pending',
  'confirmed',
  'declined',
  'cancelled',
  'refunded',
] as const;

export type TicketStatusValue = (typeof ticketStatuses)[number];

export class TicketStatus {
  private constructor(readonly value: TicketStatusValue) {}

  static create(value: string): TicketStatus {
    if (!ticketStatuses.includes(value as TicketStatusValue)) {
      throw new InvalidTicketStatusError(value);
    }
    return new TicketStatus(value as TicketStatusValue);
  }

  static pending(): TicketStatus {
    return new TicketStatus('pending');
  }

  static confirmed(): TicketStatus {
    return new TicketStatus('confirmed');
  }

  static declined(): TicketStatus {
    return new TicketStatus('declined');
  }

  confirm(): TicketStatus {
    if (this.value !== 'pending') throw new TicketNotOperableError();
    return new TicketStatus('confirmed');
  }

  decline(): TicketStatus {
    if (this.value !== 'pending') throw new TicketNotOperableError();
    return new TicketStatus('declined');
  }

  cancel(): TicketStatus {
    if (this.value !== 'pending') throw new TicketNotOperableError();
    return new TicketStatus('cancelled');
  }

  refund(): TicketStatus {
    if (this.value !== 'confirmed') throw new TicketNotOperableError();
    return new TicketStatus('refunded');
  }

  equals(other: TicketStatus): boolean {
    return this.value === other.value;
  }
}
