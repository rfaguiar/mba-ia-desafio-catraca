import { EventId } from '../event/event-id.vo.js';
import { UserId } from '../identity/user-id.vo.js';
import { BuyerEmail } from './buyer-email.vo.js';
import { InvalidTicketIdentityError } from './errors.js';
import {
  SaleChannel,
  type SaleChannelValue,
} from './sale-channel.vo.js';
import { TicketCode } from './ticket-code.vo.js';
import { TicketId } from './ticket-id.vo.js';
import { TicketPrice } from './ticket-price.vo.js';
import {
  TicketStatus,
  type TicketStatusValue,
} from './ticket-status.vo.js';

type CreateTicketInput = {
  eventId: string;
  channel: string;
  participantId?: string | undefined;
  buyerEmail?: string | undefined;
  priceCents: number;
  now: Date;
};

type RestoreTicketInput = {
  id: string;
  code: string;
  eventId: string;
  participantId: string | null;
  buyerEmail: string | null;
  channel: string;
  status: string;
  checkedIn: boolean;
  checkedInAt: Date | null;
  priceCents: number;
  createdAt: Date;
  updatedAt: Date;
};

export class Ticket {
  private constructor(
    private readonly _id: TicketId,
    private readonly _code: TicketCode,
    private readonly _eventId: EventId,
    private readonly _participantId: UserId | null,
    private readonly _buyerEmail: BuyerEmail | null,
    private readonly _channel: SaleChannel,
    private _status: TicketStatus,
    private readonly _checkedIn: boolean,
    private readonly _checkedInAt: Date | null,
    private readonly _price: TicketPrice,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  static create(input: CreateTicketInput): Ticket {
    const channel = SaleChannel.create(input.channel);
    const identity = Ticket.createIdentity(channel.value, input);

    return new Ticket(
      TicketId.generate(),
      TicketCode.generate(),
      EventId.from(input.eventId),
      identity.participantId,
      identity.buyerEmail,
      channel,
      TicketStatus.pending(),
      false,
      null,
      TicketPrice.create(input.priceCents),
      new Date(input.now),
      new Date(input.now),
    );
  }

  static restore(input: RestoreTicketInput): Ticket {
    return new Ticket(
      TicketId.from(input.id),
      TicketCode.fromTrusted(input.code),
      EventId.from(input.eventId),
      input.participantId === null ? null : UserId.from(input.participantId),
      input.buyerEmail === null
        ? null
        : BuyerEmail.fromTrusted(input.buyerEmail),
      SaleChannel.create(input.channel),
      TicketStatus.create(input.status),
      input.checkedIn,
      input.checkedInAt === null ? null : new Date(input.checkedInAt),
      TicketPrice.fromTrusted(input.priceCents),
      new Date(input.createdAt),
      new Date(input.updatedAt),
    );
  }

  private static createIdentity(
    channel: SaleChannelValue,
    input: Pick<CreateTicketInput, 'participantId' | 'buyerEmail'>,
  ): {
    participantId: UserId | null;
    buyerEmail: BuyerEmail | null;
  } {
    if (channel === 'web' && input.participantId && !input.buyerEmail) {
      return {
        participantId: UserId.from(input.participantId),
        buyerEmail: null,
      };
    }

    if (channel === 'partner' && !input.participantId && input.buyerEmail) {
      return {
        participantId: null,
        buyerEmail: BuyerEmail.create(input.buyerEmail),
      };
    }

    throw new InvalidTicketIdentityError();
  }

  get id(): string {
    return this._id.value;
  }

  get code(): string {
    return this._code.value;
  }

  get eventId(): string {
    return this._eventId.value;
  }

  get participantId(): string | null {
    return this._participantId?.value ?? null;
  }

  get buyerEmail(): string | null {
    return this._buyerEmail?.value ?? null;
  }

  get channel(): SaleChannelValue {
    return this._channel.value;
  }

  get status(): TicketStatusValue {
    return this._status.value;
  }

  get checkedIn(): boolean {
    return this._checkedIn;
  }

  get checkedInAt(): Date | null {
    return this._checkedInAt === null ? null : new Date(this._checkedInAt);
  }

  get priceCents(): number {
    return this._price.value;
  }

  get createdAt(): Date {
    return new Date(this._createdAt);
  }

  get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  confirm(now: Date): boolean {
    if (!this._status.equals(TicketStatus.pending())) return false;

    this._status = this._status.confirm();
    this._updatedAt = new Date(now);
    return true;
  }

  decline(now: Date): boolean {
    if (!this._status.equals(TicketStatus.pending())) return false;

    this._status = this._status.decline();
    this._updatedAt = new Date(now);
    return true;
  }

  cancel(now: Date): boolean {
    if (!this._status.equals(TicketStatus.pending())) return false;

    this._status = this._status.cancel();
    this._updatedAt = new Date(now);
    return true;
  }

  refund(now: Date): boolean {
    if (!this._status.equals(TicketStatus.confirmed())) return false;

    this._status = this._status.refund();
    this._updatedAt = new Date(now);
    return true;
  }

  toJSON(): never {
    throw new Error('Do not serialize Ticket directly. Use an application DTO.');
  }
}
