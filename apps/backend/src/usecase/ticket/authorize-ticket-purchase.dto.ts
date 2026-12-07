import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';

export type AuthorizeTicketPurchaseInput = Readonly<{
  principal: ResolveSessionPrincipal | null;
}>;

export type AuthorizeTicketPurchaseOutput = ResolveSessionPrincipal & {
  role: 'participant';
};
