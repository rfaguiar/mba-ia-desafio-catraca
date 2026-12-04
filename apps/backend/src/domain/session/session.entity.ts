import { UserId } from '../identity/user-id.vo.js';
import {
  InvalidSessionExpirationError,
  InvalidSessionTokenHashError,
} from './errors.js';
import { SessionId } from './session-id.vo.js';

type CreateSessionInput = {
  userId: string;
  tokenHash: string;
  ttlSeconds: number;
  createdAt?: Date;
};

type RestoreSessionInput = {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
};

const TOKEN_HASH_PATTERN = /^[a-f0-9]{64}$/u;

export class Session {
  private constructor(
    private readonly _id: SessionId,
    private readonly _userId: UserId,
    private readonly _tokenHash: string,
    private readonly _createdAt: Date,
    private readonly _expiresAt: Date,
    private _revokedAt: Date | null,
  ) {}

  static create(input: CreateSessionInput): Session {
    const createdAt = cloneDate(input.createdAt ?? new Date());
    const expiresAt = new Date(
      createdAt.getTime() + input.ttlSeconds * 1_000,
    );
    assertLifecycle(createdAt, expiresAt);
    assertTokenHash(input.tokenHash);

    return new Session(
      SessionId.generate(),
      UserId.from(input.userId),
      input.tokenHash,
      createdAt,
      expiresAt,
      null,
    );
  }

  static restore(input: RestoreSessionInput): Session {
    const createdAt = cloneDate(input.createdAt);
    const expiresAt = cloneDate(input.expiresAt);
    const revokedAt = input.revokedAt ? cloneDate(input.revokedAt) : null;
    assertLifecycle(createdAt, expiresAt, revokedAt);
    assertTokenHash(input.tokenHash);

    return new Session(
      SessionId.from(input.id),
      UserId.from(input.userId),
      input.tokenHash,
      createdAt,
      expiresAt,
      revokedAt,
    );
  }

  isActiveAt(at: Date = new Date()): boolean {
    const timestamp = at.getTime();
    return (
      Number.isFinite(timestamp) &&
      this._revokedAt === null &&
      timestamp >= this._createdAt.getTime() &&
      timestamp < this._expiresAt.getTime()
    );
  }

  revoke(at: Date = new Date()): void {
    if (this._revokedAt !== null) return;
    const revokedAt = cloneDate(at);
    assertLifecycle(this._createdAt, this._expiresAt, revokedAt);
    this._revokedAt = revokedAt;
  }

  get id(): string {
    return this._id.value;
  }

  get userId(): string {
    return this._userId.value;
  }

  get tokenHash(): string {
    return this._tokenHash;
  }

  get createdAt(): Date {
    return cloneDate(this._createdAt);
  }

  get expiresAt(): Date {
    return cloneDate(this._expiresAt);
  }

  get revokedAt(): Date | null {
    return this._revokedAt ? cloneDate(this._revokedAt) : null;
  }

  toJSON(): never {
    throw new Error('Do not serialize Session directly. Use an application DTO.');
  }
}

function assertLifecycle(
  createdAt: Date,
  expiresAt: Date,
  revokedAt: Date | null = null,
): void {
  if (
    !Number.isFinite(createdAt.getTime()) ||
    !Number.isFinite(expiresAt.getTime()) ||
    expiresAt.getTime() <= createdAt.getTime() ||
    (revokedAt !== null &&
      (!Number.isFinite(revokedAt.getTime()) ||
        revokedAt.getTime() < createdAt.getTime()))
  ) {
    throw new InvalidSessionExpirationError();
  }
}

function assertTokenHash(tokenHash: string): void {
  if (!TOKEN_HASH_PATTERN.test(tokenHash)) {
    throw new InvalidSessionTokenHashError();
  }
}

function cloneDate(value: Date): Date {
  return new Date(value.getTime());
}
