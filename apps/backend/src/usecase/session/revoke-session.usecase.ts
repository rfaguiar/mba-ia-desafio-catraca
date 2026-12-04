import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import type { RevokeSessionInput } from './revoke-session.dto.js';

export class RevokeSessionUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly sessionTokens: SessionTokenGateway,
  ) {}

  async execute(input: RevokeSessionInput): Promise<void> {
    const session = await this.sessionRepository.findByTokenHash(
      this.sessionTokens.hash(input.token),
    );
    if (!session || session.revokedAt !== null) return;

    await this.sessionRepository.revoke(session.id, new Date());
  }
}
