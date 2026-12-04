import { z } from 'zod';
import type { AuthenticateUseCase } from '../../../usecase/identity/authenticate.usecase.js';
import {
  createSessionCookie,
  readSessionCookie,
  type SessionCookieOptions,
} from '../cookies/session-cookie.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

const schema = z
  .object({
    email: z.email().trim().max(320),
    password: z.string().min(8).max(128),
  })
  .strict();

type ExecuteAuthenticate = Pick<AuthenticateUseCase, 'execute'>;

export class AuthenticateHandler implements Handler {
  constructor(
    private readonly authenticate: ExecuteAuthenticate,
    private readonly cookie: SessionCookieOptions,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const input = schema.parse(request.body);
    const currentToken = readSessionCookie(
      request.headers['cookie'],
      this.cookie.name,
    );
    const output = await this.authenticate.execute({
      ...input,
      ...(currentToken ? { currentToken } : {}),
    });

    return {
      status: 200,
      body: { user: output.user },
      headers: {
        'set-cookie': createSessionCookie(output.sessionToken, this.cookie),
      },
    };
  }
}
