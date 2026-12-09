import { createHash, timingSafeEqual } from 'node:crypto';
import { PartnerUnauthorizedError } from '../../../domain/partner/errors.js';
import type { HttpRequest } from '../types.js';

export class PartnerApiKeyMiddleware {
  private readonly expectedDigest: Buffer;

  constructor(apiKey: string) {
    this.expectedDigest = digest(apiKey);
  }

  authenticate(request: Pick<HttpRequest, 'headers'>): void {
    const provided = request.headers['x-api-key'];
    if (typeof provided !== 'string') throw new PartnerUnauthorizedError();
    if (!timingSafeEqual(this.expectedDigest, digest(provided))) {
      throw new PartnerUnauthorizedError();
    }
  }
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}
