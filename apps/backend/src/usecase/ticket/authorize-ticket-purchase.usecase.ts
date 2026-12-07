import { ForbiddenError } from '../../domain/_shared/errors.js';
import type {
  AuthorizeTicketPurchaseInput,
  AuthorizeTicketPurchaseOutput,
} from './authorize-ticket-purchase.dto.js';

export class AuthorizeTicketPurchaseUseCase {
  execute(
    input: AuthorizeTicketPurchaseInput,
  ): AuthorizeTicketPurchaseOutput {
    if (input.principal?.role !== 'participant') throw new ForbiddenError();
    return {
      ...input.principal,
      role: 'participant',
    };
  }
}
