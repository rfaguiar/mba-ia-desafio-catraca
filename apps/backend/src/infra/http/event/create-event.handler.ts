import { z } from 'zod';
import type { AuthorizeEventMutationUseCase } from '../../../usecase/event/authorize-event-mutation.usecase.js';
import type { CreateEventUseCase } from '../../../usecase/event/create-event.usecase.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z
  .object({
    name: z
      .string()
      .trim()
      .refine((value) => hasCodePointLength(value, 2, 120)),
    startsAt: z.iso.datetime({ offset: true }),
    location: z
      .string()
      .trim()
      .refine((value) => hasCodePointLength(value, 2, 300)),
    capacity: z.number().int().min(1).max(2_147_483_647),
    priceCents: z.number().int().min(1).max(2_147_483_647),
  })
  .strict();

type ExecuteCreateEvent = Pick<CreateEventUseCase, 'execute'>;

export class CreateEventHandler implements Handler {
  constructor(
    private readonly createEvent: ExecuteCreateEvent,
    private readonly authorizeEventMutation: Pick<
      AuthorizeEventMutationUseCase,
      'execute'
    >,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    await this.authorizeEventMutation.execute({
      principal: request.principal ?? null,
    });
    const input = schema.parse(request.body);
    const output = await this.createEvent.execute({
      ...input,
      principal: request.principal ?? null,
    });
    return { status: 201, body: output };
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
