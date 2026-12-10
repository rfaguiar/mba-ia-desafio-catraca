import { z } from 'zod';
import { InternalAppError } from '../../../domain/_shared/errors.js';
import {
  PartnerEventNotAvailableError,
  PartnerInvalidRequestError,
} from '../../../domain/partner/errors.js';
import type {
  CreatePartnerPurchaseInput,
  CreatePartnerPurchaseOutput,
} from '../../../usecase/partner/create-partner-purchase.dto.js';
import type {
  Handler,
  HttpRequest,
  HttpResponse,
} from '../types.js';

const partnerPurchaseBodySchema = z
  .object({
    buyerEmail: z.string().trim().toLowerCase().max(320).pipe(z.email()),
    cardNumber: z.string().regex(/^[0-9]{16}$/u),
  })
  .strict();
const partnerEventIdSchema = z.uuid();

const partnerPurchaseResponseSchema = z.object({
  ticketId: z.uuid(),
  code: z.string().min(1),
  status: z.literal('pending'),
});

export type PartnerPurchaseBody = z.infer<typeof partnerPurchaseBodySchema>;

export function parsePartnerPurchaseBody(input: unknown): PartnerPurchaseBody {
  const parsed = partnerPurchaseBodySchema.safeParse(input);
  if (!parsed.success) throw new PartnerInvalidRequestError();
  return parsed.data;
}

type CreatePartnerPurchaseOperation = Readonly<{
  execute(
    input: CreatePartnerPurchaseInput,
  ): Promise<CreatePartnerPurchaseOutput>;
}>;

export class CreatePurchaseHandler implements Handler {
  constructor(
    private readonly createPartnerPurchase: CreatePartnerPurchaseOperation,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const body = parsePartnerPurchaseBody(request.body);
    const eventId = partnerEventIdSchema.safeParse(
      request.params['eventId'],
    );
    if (!eventId.success) throw new PartnerEventNotAvailableError();
    const output = await this.createPartnerPurchase.execute({
      eventId: eventId.data,
      ...body,
    });
    const response = partnerPurchaseResponseSchema.safeParse(output);
    if (!response.success) throw new InternalAppError();
    return {
      status: 202,
      body: response.data,
    };
  }
}
