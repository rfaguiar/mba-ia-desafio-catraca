import { describe, expect, test } from 'vitest';
import { webBaseUrlSchema } from './env.js';

describe('webBaseUrlSchema', () => {
  test.each([
    'https://catraca.example',
    'http://127.0.0.1:3000',
    'http://localhost:3000',
  ])('accepts %s', (url) => {
    expect(webBaseUrlSchema.safeParse(url).success).toBe(true);
  });

  test.each([
    'file:///tmp/catraca',
    'http://catraca.example',
    'ftp://127.0.0.1:3000',
  ])('rejects %s', (url) => {
    expect(webBaseUrlSchema.safeParse(url).success).toBe(false);
  });
});
