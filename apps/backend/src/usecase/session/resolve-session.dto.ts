import type {
  IdentityPrincipal,
  IdentityPrincipalSnapshot,
} from '../../domain/authorization/identity-principal.vo.js';

export type ResolveSessionInput = {
  token: string;
};

export type ResolveSessionPrincipal = IdentityPrincipalSnapshot;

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
