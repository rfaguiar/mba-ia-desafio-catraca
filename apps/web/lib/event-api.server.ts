import { backendUrl } from './backend';
import {
  type OrganizerEvent,
  type PublicEvent,
  readPublicEvents,
  toEventApiError,
} from './event-api';
import { getSessionCookieHeader } from './session';

export async function listOrganizerEvents(): Promise<OrganizerEvent[]> {
  const response = await serverEventRequest('api/organizer/events');
  if (!response.ok) {
    throw toEventApiError(response.status, await response.json());
  }
  return await response.json() as OrganizerEvent[];
}

export async function getOrganizerEvent(
  eventId: string,
): Promise<OrganizerEvent | null> {
  const response = await serverEventRequest(
    `api/organizer/events/${encodeURIComponent(eventId)}`,
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw toEventApiError(response.status, await response.json());
  }
  return await response.json() as OrganizerEvent;
}

export async function listPublicEvents(): Promise<PublicEvent[]> {
  const response = await fetch(backendUrl('api/events', ''), {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw toEventApiError(response.status, await response.json());
  }
  return readPublicEvents(await response.json());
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
