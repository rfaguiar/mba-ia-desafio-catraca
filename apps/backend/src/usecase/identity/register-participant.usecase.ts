import { Email } from '../../domain/identity/email.vo.js';
import {
  EmailAlreadyTakenError,
  InvalidRegistrationInputError,
} from '../../domain/identity/errors.js';
import type { PasswordHasherGateway } from '../../domain/identity/password-hasher.gateway.js';
import { Password } from '../../domain/identity/password.vo.js';
import { User } from '../../domain/identity/user.entity.js';
import type { UserRepository } from '../../domain/identity/user.repository.js';
import {
  type RegisterParticipantInput,
  type RegisterParticipantOutput,
  toOutput,
} from './register-participant.dto.js';

export class RegisterParticipantUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasherGateway,
  ) {}

  async execute(
    input: RegisterParticipantInput,
  ): Promise<RegisterParticipantOutput> {
    if ('role' in input) throw new InvalidRegistrationInputError('role');

    const email = Email.create(input.email);
    const existing = await this.userRepository.findByEmail(email.value);
    if (existing) throw new EmailAlreadyTakenError();

    Password.create(input.password);
    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = User.create({
      name: input.name,
      email: email.value,
      password: input.password,
      passwordHash,
    });
    await this.userRepository.save(user);

    return toOutput(user);
  }
}
