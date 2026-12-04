import type { RevokeSessionUseCase } from '../../../usecase/session/revoke-session.usecase.js';
import {
  clearSessionCookie,
  readSessionCookie,
  type SessionCookieOptions,
} from '../cookies/session-cookie.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecuteRevokeSession = Pick<RevokeSessionUseCase, 'execute'>;

export class RevokeSessionHandler implements Handler {
  constructor(
    private readonly revokeSession: ExecuteRevokeSession,
    private readonly cookie: SessionCookieOptions,
  ) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const token = readSessionCookie(
      request.headers['cookie'],
      this.cookie.name,
    );
    if (token) await this.revokeSession.execute({ token });

    return {
      status: 204,
      headers: {
        'set-cookie': clearSessionCookie(this.cookie),
      },
    };
  }
}
