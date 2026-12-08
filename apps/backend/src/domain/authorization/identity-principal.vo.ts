export type IdentityPrincipalRole = 'organizer' | 'participant';

export type IdentityPrincipalSnapshot = Readonly<{
  id: string;
  name: string;
  email: string;
  role: IdentityPrincipalRole;
}>;

export class IdentityPrincipal {
  private constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly role: IdentityPrincipalRole,
  ) {}

  static create(input: IdentityPrincipalSnapshot): IdentityPrincipal {
    return new IdentityPrincipal(
      input.id,
      input.name,
      input.email,
      input.role,
    );
  }

  get value(): IdentityPrincipalSnapshot {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      role: this.role,
    };
  }

  equals(other: IdentityPrincipal): boolean {
    return (
      this.id === other.id &&
      this.name === other.name &&
      this.email === other.email &&
      this.role === other.role
    );
  }

  toJSON(): never {
    throw new Error(
      'Do not serialize IdentityPrincipal directly. Use an application DTO.',
    );
  }
}
