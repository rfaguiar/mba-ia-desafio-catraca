import { backendUrl } from './backend';
import { getSessionCookieHeader } from './session';

export type AuthorizationResource = {
  id: string;
  name: string;
};

export async function getAuthorizationResources(): Promise<
  AuthorizationResource[] | null
> {
  const response = await authorizedFetch('api/f02/authorization/events');
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(
      `Authorization resource list failed with status ${response.status}`,
    );
  }
  return readResources(await response.json());
}

export async function getAuthorizationResource(
  eventId: string,
): Promise<AuthorizationResource | null> {
  const response = await authorizedFetch(
    `api/f02/authorization/events/${encodeURIComponent(eventId)}`,
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(
      `Authorization resource detail failed with status ${response.status}`,
    );
  }
  return readResource(await response.json());
}

async function authorizedFetch(path: string): Promise<Response> {
  const cookie = await getSessionCookieHeader();
  if (!cookie) throw new Error('Authenticated resource requested without session');
  return fetch(backendUrl(path, ''), {
    headers: { cookie },
    cache: 'no-store',
  });
}

function readResources(value: unknown): AuthorizationResource[] {
  if (!Array.isArray(value)) {
    throw new Error('Authorization resource list is invalid');
  }
  return value.map(readResource);
}

function readResource(value: unknown): AuthorizationResource {
  if (!value || typeof value !== 'object') {
    throw new Error('Authorization resource is invalid');
  }
  const id = Reflect.get(value, 'id');
  const name = Reflect.get(value, 'name');
  if (typeof id !== 'string' || typeof name !== 'string') {
    throw new Error('Authorization resource is invalid');
  }
  return { id, name };
}
