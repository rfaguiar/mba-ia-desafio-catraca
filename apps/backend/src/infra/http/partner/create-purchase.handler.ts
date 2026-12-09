import { z } from 'zod';
import { PartnerInvalidRequestError } from '../../../domain/partner/errors.js';

const partnerPurchaseBodySchema = z
  .object({
    buyerEmail: z.string().trim().toLowerCase().max(320).pipe(z.email()),
    cardNumber: z.string().regex(/^[0-9]{16}$/u),
  })
  .strict();

export type PartnerPurchaseBody = z.infer<typeof partnerPurchaseBodySchema>;

export function parsePartnerPurchaseBody(input: unknown): PartnerPurchaseBody {
  const parsed = partnerPurchaseBodySchema.safeParse(input);
  if (!parsed.success) throw new PartnerInvalidRequestError();
  return parsed.data;
}
