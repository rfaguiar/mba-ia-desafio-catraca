import { backendUrl } from './backend';
import type { OperationalPanel } from './operational-panel-api';
import { getSessionCookieHeader } from './session';

export async function getOperationalPanel(
  eventId: string,
): Promise<OperationalPanel | null> {
  const cookie = await getSessionCookieHeader();
  if (!cookie) return null;
  const webUrl = process.env['WEB_BASE_URL'];
  if (!webUrl) throw new Error('WEB_BASE_URL is required');

  const response = await fetch(
    backendUrl(
      `api/organizer/events/${encodeURIComponent(eventId)}/dashboard`,
      '',
    ),
    {
      headers: { cookie, origin: new URL(webUrl).origin },
      cache: 'no-store',
    },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Operational panel request failed: ${response.status}`);
  }
  return await response.json() as OperationalPanel;
}
