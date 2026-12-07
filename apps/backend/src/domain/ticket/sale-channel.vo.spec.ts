import { describe, expect, test } from 'vitest';
import { InvalidSaleChannelError } from './errors.js';
import { SaleChannel } from './sale-channel.vo.js';

describe('SaleChannel', () => {
  test.each(['web', 'partner'])('accepts %s', (value) => {
    const channel = SaleChannel.create(value);

    expect(channel.value).toBe(value);
    expect(channel.equals(SaleChannel.create(value))).toBe(true);
  });

  test('rejects an unknown channel', () => {
    expect(() => SaleChannel.create('retail')).toThrow(
      InvalidSaleChannelError,
    );
  });
});
