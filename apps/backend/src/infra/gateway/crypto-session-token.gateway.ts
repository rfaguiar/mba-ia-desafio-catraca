import { createHash, randomBytes } from 'node:crypto';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';

export class CryptoSessionTokenGateway implements SessionTokenGateway {
  generate(): string {
    return randomBytes(32).toString('base64url');
  }

  hash(rawToken: string): string {
    return createHash('sha256').update(rawToken, 'utf8').digest('hex');
  }
}
