import { ForbiddenError } from '../../domain/_shared/errors.js';
import type {
  AuthorizeTicketPurchaseInput,
  AuthorizeTicketPurchaseOutput,
} from './authorize-ticket-purchase.dto.js';

export class AuthorizeTicketPurchaseUseCase {
  async execute(
    input: AuthorizeTicketPurchaseInput,
  ): Promise<AuthorizeTicketPurchaseOutput> {
    if (input.principal?.role !== 'participant') throw new ForbiddenError();
    return {
      ...input.principal,
      role: 'participant',
    };
  }
}
