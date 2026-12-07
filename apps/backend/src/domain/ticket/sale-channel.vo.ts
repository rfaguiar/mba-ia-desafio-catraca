import { InvalidSaleChannelError } from './errors.js';

export const saleChannels = ['web', 'partner'] as const;

export type SaleChannelValue = (typeof saleChannels)[number];

export class SaleChannel {
  private constructor(readonly value: SaleChannelValue) {}

  static create(value: string): SaleChannel {
    if (!saleChannels.includes(value as SaleChannelValue)) {
      throw new InvalidSaleChannelError(value);
    }
    return new SaleChannel(value as SaleChannelValue);
  }

  equals(other: SaleChannel): boolean {
    return this.value === other.value;
  }
}
