import type { User } from '../../domain/identity/user.entity.js';

export type RegisterParticipantInput = {
  name: string;
  email: string;
  password: string;
};

export type RegisterParticipantOutput = {
  user: {
    id: string;
    name: string;
    email: string;
    role: 'participant';
  };
};

export function toOutput(user: User): RegisterParticipantOutput {
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'participant',
    },
  };
}
