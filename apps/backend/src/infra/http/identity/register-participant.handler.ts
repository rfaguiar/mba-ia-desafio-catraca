import { z } from 'zod';
import type { RegisterParticipantUseCase } from '../../../usecase/identity/register-participant.usecase.js';
import {
  createSessionCookie,
  type SessionCookieOptions,
} from '../cookies/session-cookie.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z
  .object({
    name: z
      .string()
      .trim()
      .refine((value) => hasCodePointLength(value, 2, 120)),
    email: z.string().trim().pipe(z.email().max(320)),
    password: z
      .string()
      .refine((value) => hasCodePointLength(value, 8, 128)),
  })
  .strict();

type ExecuteRegisterParticipant = Pick<RegisterParticipantUseCase, 'execute'>;

export class RegisterParticipantHandler implements Handler {
  constructor(
    private readonly registerParticipant: ExecuteRegisterParticipant,
    private readonly cookie: SessionCookieOptions,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const input = schema.parse(request.body);
    const output = await this.registerParticipant.execute(input);

    return {
      status: 201,
      body: { user: output.user },
      headers: {
        'set-cookie': createSessionCookie(output.sessionToken, this.cookie),
      },
    };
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
