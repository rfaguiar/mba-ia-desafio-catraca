import { Id } from '../_shared/id.vo.js';

export class TicketId extends Id {
  static override generate(): TicketId {
    return new TicketId(super.generate().value);
  }

  static override from(value: string): TicketId {
    return new TicketId(super.from(value).value);
  }
}
