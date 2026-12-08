import { describe, expect, test } from 'vitest';
import { fastifyLogRedaction } from './fastify-server.js';

describe('Fastify sensitive-field log redaction', () => {
  test('redacts the complete card and transient suffix at request boundaries', () => {
    expect(fastifyLogRedaction.paths).toEqual(
      expect.arrayContaining([
        'req.body.cardNumber',
        'req.body.cardSuffix',
        'req.body.payload.cardNumber',
        'req.body.payload.cardSuffix',
        '*.cardNumber',
        '*.cardSuffix',
      ]),
    );
  });
});
