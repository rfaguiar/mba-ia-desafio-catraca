import { Id } from '../_shared/id.vo.js';

export class SessionId extends Id {
  static override generate(): SessionId {
    return new SessionId(super.generate().value);
  }

  static override from(value: string): SessionId {
    return new SessionId(super.from(value).value);
  }
}
