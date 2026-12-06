import { backendUrl } from './backend';
import {
  type OrganizerEvent,
  EventApiError,
} from './event-api';
import { getSessionCookieHeader } from './session';

export async function listOrganizerEvents(): Promise<OrganizerEvent[]> {
  const response = await serverEventRequest('api/organizer/events');
  if (!response.ok) throw await toEventApiError(response);
  return await response.json() as OrganizerEvent[];
}

export async function getOrganizerEvent(
  eventId: string,
): Promise<OrganizerEvent | null> {
  const response = await serverEventRequest(
    `api/organizer/events/${encodeURIComponent(eventId)}`,
  );
  if (response.status === 404) return null;
  if (!response.ok) throw await toEventApiError(response);
  return await response.json() as OrganizerEvent;
}

async function serverEventRequest(path: string): Promise<Response> {
  const cookie = await getSessionCookieHeader();
  if (!cookie) {
    return Response.json({ error: 'unauthenticated' }, { status: 401 });
  }

  return fetch(backendUrl(path, ''), {
    headers: { cookie },
    cache: 'no-store',
  });
}

async function toEventApiError(response: Response): Promise<EventApiError> {
  const body: unknown = await response.json();
  const code =
    body && typeof body === 'object' ? Reflect.get(body, 'error') : null;
  return new EventApiError(
    response.status,
    typeof code === 'string' ? code : 'internal_error',
  );
}
