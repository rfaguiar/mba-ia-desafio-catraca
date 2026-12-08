import type { IdentityPrincipalSnapshot } from '../../domain/authorization/identity-principal.vo.js';

export type AuthorizeTicketPurchaseInput = Readonly<{
  principal: IdentityPrincipalSnapshot | null;
}>;

export type AuthorizeTicketPurchaseOutput = IdentityPrincipalSnapshot & {
  role: 'participant';
};
