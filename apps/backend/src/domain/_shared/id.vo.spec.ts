import { describe, expect, test } from 'vitest';
import { Id } from './id.vo.js';

describe('Id', () => {
  test('generates an opaque UUID', () => {
    expect(Id.generateValue()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
