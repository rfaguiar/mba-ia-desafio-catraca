import { IdentityPrincipal } from '../../domain/authorization/identity-principal.vo.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import {
  type ResolveSessionInput,
  type ResolveSessionOutput,
  toOutput,
} from './resolve-session.dto.js';

export class ResolveSessionUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly userRepository: UserRepository,
    private readonly sessionTokens: SessionTokenGateway,
  ) {}

  async execute(input: ResolveSessionInput): Promise<ResolveSessionOutput> {
    const tokenHash = this.sessionTokens.hash(input.token);
    const session = await this.sessionRepository.findByTokenHash(tokenHash);
    if (!session || !session.isActiveAt()) return null;

    const user = await this.userRepository.findById(session.userId);
    return toOutput(
      user
        ? IdentityPrincipal.create({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          })
        : null,
    );
  }
}
