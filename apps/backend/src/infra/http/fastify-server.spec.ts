import { Writable } from 'node:stream';
import pino from 'pino';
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
        'req.headers.x-api-key',
        '*.cardNumber',
        '*.cardSuffix',
      ]),
    );
  });

  test('redacts root and nested payment fields from emitted JSON', () => {
    const lines: string[] = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(chunk.toString());
        callback();
      },
    });
    const logger = pino({ redact: fastifyLogRedaction }, destination);

    logger.info({
      cardNumber: '4000000000000001',
      payload: { cardNumber: '4000000000000002' },
      job: {
        payload: {
          cardNumber: '4000000000000003',
          cardSuffix: '0003',
        },
      },
      req: {
        headers: {
          'x-api-key': 'catraca-local-partner-api-key-v1',
        },
      },
    }, 'payment');

    const output = lines.join('');
    expect(output).not.toMatch(/400000000000000[123]/u);
    expect(output).not.toContain('"cardSuffix":"0003"');
    expect(output).not.toContain('catraca-local-partner-api-key-v1');
    expect(output).toContain('[REDACTED]');
  });
});
