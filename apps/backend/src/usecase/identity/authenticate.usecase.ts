import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import { Email } from '../../domain/identity/email.vo.js';
import { InvalidCredentialsError } from '../../domain/identity/errors.js';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
import { Session } from '../../domain/session/session.entity.js';
import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import {
  type AuthenticateInput,
  type AuthenticateOutput,
  toOutput,
} from './authenticate.dto.js';

export class AuthenticateUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly sessionRepository: SessionRepository,
    private readonly passwordHasher: PasswordHasherGateway,
    private readonly sessionTokens: SessionTokenGateway,
    private readonly unitOfWork: UnitOfWork,
    private readonly sessionTtlSeconds: number,
  ) {}

  async execute(input: AuthenticateInput): Promise<AuthenticateOutput> {
    const email = Email.create(input.email);
    const user = await this.userRepository.findByEmail(email.value);
    const authenticated = user
      ? await this.passwordHasher.verify(input.password, user.passwordHash)
      : await this.passwordHasher.verifyDummy(input.password);
    if (!user || !authenticated) throw new InvalidCredentialsError();

    const rawToken = this.sessionTokens.generate();
    const session = Session.create({
      userId: user.id,
      tokenHash: this.sessionTokens.hash(rawToken),
      ttlSeconds: this.sessionTtlSeconds,
    });

    await this.unitOfWork.run(async () => {
      if (input.currentToken) {
        const previous = await this.sessionRepository.findByTokenHash(
          this.sessionTokens.hash(input.currentToken),
        );
        if (previous && previous.revokedAt === null) {
          await this.sessionRepository.revoke(previous.id, new Date());
        }
      }
      await this.sessionRepository.save(session);
    });

    return toOutput(user, rawToken);
  }
}
