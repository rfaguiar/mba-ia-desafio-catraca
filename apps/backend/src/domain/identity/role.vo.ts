import { InvalidRoleError } from './errors.js';

export const roles = ['organizer', 'participant'] as const;

export type RoleValue = (typeof roles)[number];

export class Role {
  private constructor(readonly value: RoleValue) {}

  static create(value: string): Role {
    if (roles.includes(value as RoleValue)) {
      return new Role(value as RoleValue);
    }

    throw new InvalidRoleError(value);
  }

  equals(other: Role): boolean {
    return this.value === other.value;
  }
}
