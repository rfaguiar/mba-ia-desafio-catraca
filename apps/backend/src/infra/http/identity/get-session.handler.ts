import { UnauthenticatedError } from '../../../domain/_shared/errors.js';
import type { ResolveSessionUseCase } from '../../../usecase/session/resolve-session.usecase.js';
import { readSessionCookie } from '../cookies/session-cookie.js';
import type { Handler, HttpRequest, HttpResponse } from '../types.js';

type ExecuteResolveSession = Pick<ResolveSessionUseCase, 'execute'>;

export class GetSessionHandler implements Handler {
  constructor(private readonly resolveSession: ExecuteResolveSession) {}

  async handle(request: HttpRequest): Promise<HttpResponse> {
    const token = readSessionCookie(request.headers['cookie']);
    if (!token) throw new UnauthenticatedError();

    const user = await this.resolveSession.execute({ token });
    if (!user) throw new UnauthenticatedError();

    return {
      status: 200,
      body: { user },
    };
  }
}
