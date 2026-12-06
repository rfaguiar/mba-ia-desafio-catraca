import { z } from 'zod';
import type { AuthorizeEventMutationUseCase } from '../../../usecase/event/authorize-event-mutation.usecase.js';
import type { UpdateEventUseCase } from '../../../usecase/event/update-event.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z
  .object({
    name: z
      .string()
      .trim()
      .refine((value) => hasCodePointLength(value, 2, 120))
      .optional(),
    startsAt: z.iso.datetime({ offset: true }).optional(),
    location: z
      .string()
      .trim()
      .refine((value) => hasCodePointLength(value, 2, 300))
      .optional(),
    capacity: z.number().int().min(1).max(2_147_483_647).optional(),
    priceCents: z.number().int().min(1).max(2_147_483_647).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);

type ExecuteUpdateEvent = Pick<UpdateEventUseCase, 'execute'>;

export class UpdateEventHandler implements Handler {
  constructor(
    private readonly updateEvent: ExecuteUpdateEvent,
    private readonly authorizeEventMutation: Pick<
      AuthorizeEventMutationUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    await this.authorizeEventMutation.execute({
      principal: request.principal ?? null,
      eventId: request.params['eventId'] ?? '',
    });
    const input = schema.parse(request.body);
    const output = await this.updateEvent.execute({
      principal: request.principal ?? null,
      eventId: request.params['eventId'] ?? '',
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.startsAt === undefined ? {} : { startsAt: input.startsAt }),
      ...(input.location === undefined ? {} : { location: input.location }),
      ...(input.capacity === undefined ? {} : { capacity: input.capacity }),
      ...(input.priceCents === undefined
        ? {}
        : { priceCents: input.priceCents }),
    });
    return { status: 200, body: output };
  }
}

function hasCodePointLength(
  value: string,
  minimum: number,
  maximum: number,
): boolean {
  const length = [...value].length;
  return length >= minimum && length <= maximum;
}
