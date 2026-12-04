import { Email } from '../../domain/identity/email.vo.js';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import { EmailAlreadyTakenError } from '../../domain/identity/errors.js';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';
import { Password } from '../../domain/identity/password.vo.js';
import { User } from '../../domain/identity/user.entity.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
import { Session } from '../../domain/session/session.entity.js';
import type { SessionRepository } from '../../domain/session/session.repository.js';
import type { SessionTokenGateway } from '../../domain/session/session-token.gateway.js';
import {
  type RegisterParticipantInput,
  type RegisterParticipantOutput,
  toOutput,
} from './register-participant.dto.js';

export class RegisterParticipantUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly sessionRepository: SessionRepository,
    private readonly passwordHasher: PasswordHasherGateway,
    private readonly sessionTokens: SessionTokenGateway,
    private readonly unitOfWork: UnitOfWork,
    private readonly sessionTtlSeconds: number,
  ) {}

  async execute(
    input: RegisterParticipantInput,
  ): Promise<RegisterParticipantOutput> {
    const email = Email.create(input.email);
    Password.create(input.password);
    const existing = await this.userRepository.findByEmail(email.value);
    if (existing) throw new EmailAlreadyTakenError();
    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = User.create({
      name: input.name,
      email: email.value,
      password: input.password,
      passwordHash,
    });
    const sessionToken = this.sessionTokens.generate();
    const session = Session.create({
      userId: user.id,
      tokenHash: this.sessionTokens.hash(sessionToken),
      ttlSeconds: this.sessionTtlSeconds,
    });

    await this.unitOfWork.run(async () => {
      const concurrentAccount = await this.userRepository.findByEmail(
        email.value,
      );
      if (concurrentAccount) throw new EmailAlreadyTakenError();
      await this.userRepository.save(user);
      await this.sessionRepository.save(session);
    });

    return toOutput(user, sessionToken);
  }
}
