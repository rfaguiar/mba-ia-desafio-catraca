import { Id } from '../_shared/id.vo.js';

export class UserId extends Id {
  static override generate(): UserId {
    return new UserId(super.generate().value);
  }

  static override from(value: string): UserId {
    return new UserId(super.from(value).value);
  }
}
