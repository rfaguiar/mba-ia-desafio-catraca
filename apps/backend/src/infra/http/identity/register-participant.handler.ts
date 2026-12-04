import { z } from 'zod';
import type { RegisterParticipantUseCase } from '../../../usecase/identity/register-participant.usecase.js';
import {
  createSessionCookie,
  type SessionCookieOptions,
} from '../cookies/session-cookie.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.email().trim().max(320),
    password: z.string().min(8).max(128),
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
