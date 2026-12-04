import type { RoleValue } from '../../domain/identity/role.vo.js';
import type { User } from '../../domain/identity/user.entity.js';

export type AuthenticateInput = {
  email: string;
  password: string;
  currentToken?: string;
};

export type AuthenticateOutput = {
  user: {
    id: string;
    name: string;
    email: string;
    role: RoleValue;
  };
  sessionToken: string;
};

export function toOutput(
  user: User,
  sessionToken: string,
): AuthenticateOutput {
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    sessionToken,
  };
}
