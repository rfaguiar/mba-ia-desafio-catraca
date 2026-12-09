import { backendUrl } from './backend';
import { getSessionCookieHeader } from './session';
import {
  parseParticipantTicketList,
  ticketApiErrorFromBody,
  type ParticipantTicketList,
  TicketApiError,
} from './ticket-api';

export async function listParticipantTicketsOnServer(
): Promise<ParticipantTicketList> {
  const cookie = await getSessionCookieHeader();
  if (!cookie) {
    throw new TicketApiError(401, 'unauthenticated');
  }

  const response = await fetch(backendUrl('api/me/tickets', ''), {
    headers: { cookie },
    cache: 'no-store',
  });
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new TicketApiError(
      response.ok ? 502 : response.status,
      response.ok ? 'invalid_backend_response' : 'internal_error',
    );
  }

  if (!response.ok) {
    throw ticketApiErrorFromBody(response.status, body);
  }
  return parseParticipantTicketList(body);
}
