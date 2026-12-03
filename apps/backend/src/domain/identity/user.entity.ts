import { Email } from './email.vo.js';
import { InvalidNameError } from './errors.js';
import { Password } from './password.vo.js';
import { Role, type RoleValue } from './role.vo.js';
import { UserId } from './user-id.vo.js';

type CreateParticipantInput = {
  name: string;
  email: string;
  password: string;
  passwordHash: string;
};

type RestoreUserInput = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
};

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  role: RoleValue;
};

export class User {
  private constructor(
    private readonly _id: UserId,
    private readonly _name: string,
    private readonly _email: Email,
    private readonly _passwordHash: string,
    private readonly _role: Role,
    private readonly _createdAt: Date,
    private readonly _updatedAt: Date,
  ) {}

  static create(input: CreateParticipantInput): User {
    const now = new Date();
    Password.create(input.password);

    return new User(
      UserId.generate(),
      normalizeName(input.name),
      Email.create(input.email),
      input.passwordHash,
      Role.create('participant'),
      now,
      now,
    );
  }

  static restore(input: RestoreUserInput): User {
    return new User(
      UserId.from(input.id),
      input.name,
      Email.fromTrusted(input.email),
      input.passwordHash,
      Role.create(input.role),
      input.createdAt,
      input.updatedAt,
    );
  }

  get id(): string {
    return this._id.value;
  }

  get passwordHash(): string {
    return this._passwordHash;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get profile(): UserProfile {
    return {
      id: this.id,
      name: this._name,
      email: this._email.value,
      role: this._role.value,
    };
  }

  toJSON(): never {
    throw new Error('Do not serialize User directly. Use profile.');
  }
}

function normalizeName(raw: string): string {
  const name = raw.trim();
  if (name.length < 2 || name.length > 120) throw new InvalidNameError();
  return name;
}
