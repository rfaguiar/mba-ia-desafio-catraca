import { Id } from '../_shared/id.vo.js';

export class EventId extends Id {
  static override generate(): EventId {
    return new EventId(super.generate().value);
  }

  static override from(value: string): EventId {
    return new EventId(super.from(value).value);
  }
}
