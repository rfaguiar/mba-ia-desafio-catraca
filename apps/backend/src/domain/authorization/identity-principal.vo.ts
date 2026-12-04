import type { RoleValue } from '../identity/role.vo.js';
import type { User } from '../identity/user.entity.js';

export class IdentityPrincipal {
  private constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly role: RoleValue,
  ) {}

  static create(user: User): IdentityPrincipal {
    return new IdentityPrincipal(user.id, user.name, user.email, user.role);
  }

  toJSON(): never {
    throw new Error(
      'Do not serialize IdentityPrincipal directly. Use an application DTO.',
    );
  }
}
