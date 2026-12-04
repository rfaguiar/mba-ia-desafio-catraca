import type { RevokeSessionUseCase } from '../../../usecase/session/revoke-session.usecase.js';
import {
  clearSessionCookie,
  readSessionCookie,
} from '../cookies/session-cookie.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecuteRevokeSession = Pick<RevokeSessionUseCase, 'execute'>;

export class RevokeSessionHandler implements Handler {
  constructor(private readonly revokeSession: ExecuteRevokeSession) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const token = readSessionCookie(request.headers['cookie']);
    if (token) await this.revokeSession.execute({ token });

    return {
      status: 204,
      headers: {
        'set-cookie': clearSessionCookie(),
      },
    };
  }
}
