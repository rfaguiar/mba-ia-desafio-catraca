import { hash, verify } from 'argon2';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';

export type Argon2PasswordOptions = {
  memoryCost: number;
  timeCost: number;
  parallelism: number;
};

export class Argon2PasswordGateway implements PasswordHasherGateway {
  private constructor(
    private readonly options: Argon2PasswordOptions,
    private readonly dummyHash: string,
  ) {}

  static async create(
    options: Argon2PasswordOptions,
  ): Promise<Argon2PasswordGateway> {
    const dummyHash = await hash('catraca-dummy-password', options);
    return new Argon2PasswordGateway(options, dummyHash);
  }

  async hash(password: string): Promise<string> {
    return hash(password, {
      memoryCost: this.options.memoryCost,
      timeCost: this.options.timeCost,
      parallelism: this.options.parallelism,
    });
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    if (!isValidArgon2IdHash(passwordHash)) return false;
    return verify(passwordHash, password);
  }

  async verifyDummy(password: string): Promise<boolean> {
    return this.verify(password, this.dummyHash);
  }
}

function isValidArgon2IdHash(value: string): boolean {
  const match =
    /^\$argon2id\$v=(\d+)\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(
      value,
    );
  if (!match) return false;

  const [, version, memoryCost, timeCost, parallelism, salt, hash] = match;
  const memory = Number(memoryCost);
  const time = Number(timeCost);
  const lanes = Number(parallelism);
  if (
    version !== '19' ||
    !isCanonicalDecimal(version) ||
    !isCanonicalDecimal(memoryCost) ||
    !isCanonicalDecimal(timeCost) ||
    !isCanonicalDecimal(parallelism) ||
    !Number.isSafeInteger(memory) ||
    !Number.isSafeInteger(time) ||
    !Number.isSafeInteger(lanes) ||
    memory < 8 ||
    memory > 4_194_304 ||
    time < 1 ||
    time > 1_000_000 ||
    lanes < 1 ||
    lanes > 16_777_215 ||
    memory < 8 * lanes
  ) {
    return false;
  }

  return (
    isDecodableBase64(salt, 16) &&
    isDecodableBase64(hash, 32)
  );
}

function isDecodableBase64(value: string | undefined, minimumBytes: number): boolean {
  if (!value) return false;

  try {
    const decoded = Buffer.from(value, 'base64');
    const canonical = decoded.toString('base64').replace(/=+$/u, '');
    return canonical === value && decoded.byteLength >= minimumBytes;
  } catch {
    return false;
  }
}

function isCanonicalDecimal(value: string | undefined): boolean {
  if (!value || !/^(0|[1-9]\d*)$/u.test(value)) return false;
  return String(Number(value)) === value;
}
