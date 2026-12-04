import { UnauthenticatedError } from '../../../domain/_shared/errors.js';
import type {
  ResolveSessionPrincipal,
} from '../../../usecase/session/resolve-session.dto.js';
import type { ResolveSessionUseCase } from '../../../usecase/session/resolve-session.usecase.js';
import { readSessionCookie } from '../cookies/session-cookie.js';
import type { HttpRequest } from '../types.js';

type ExecuteResolveSession = Pick<ResolveSessionUseCase, 'execute'>;

export class SessionAuthenticationMiddleware {
  constructor(
    private readonly resolveSession: ExecuteResolveSession,
    private readonly cookieName: string,
  ) {}

  async authenticate(request: HttpRequest): Promise<ResolveSessionPrincipal> {
    const token = readSessionCookie(request.headers['cookie'], this.cookieName);
    if (!token) throw new UnauthenticatedError();

    const principal = await this.resolveSession.execute({ token });
    if (!principal) throw new UnauthenticatedError();
    return principal;
  }
}
