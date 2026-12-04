import type { IdentityPrincipal } from '../../domain/authorization/identity-principal.vo.js';
import type { RoleValue } from '../../domain/identity/role.vo.js';

export type ResolveSessionInput = {
  token: string;
};

export type ResolveSessionPrincipal = {
  id: string;
  name: string;
  email: string;
  role: RoleValue;
};

export type ResolveSessionOutput = ResolveSessionPrincipal | null;

export function toOutput(
  principal: IdentityPrincipal | null,
): ResolveSessionOutput {
  if (!principal) return null;
  return {
    id: principal.id,
    name: principal.name,
    email: principal.email,
    role: principal.role,
  };
}
