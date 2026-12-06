import { cookies } from 'next/headers';
import { backendUrl } from './backend';

export type SessionPrincipal = {
  id: string;
  name: string;
  email: string;
  role: 'organizer' | 'participant';
};

export async function getSession(): Promise<SessionPrincipal | null> {
  const cookie = await getSessionCookieHeader();
  if (!cookie) return null;

  const response = await fetch(backendUrl('api/auth/session', ''), {
    headers: { cookie },
    cache: 'no-store',
  });
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`Session lookup failed with status ${response.status}`);
  }

  const body: unknown = await response.json();
  return readPrincipal(body);
}

export async function getSessionCookieHeader(): Promise<string> {
  const cookieStore = await cookies();
  const session = cookieStore.get('catraca_session');
  return session ? `${session.name}=${session.value}` : '';
}

function readPrincipal(body: unknown): SessionPrincipal | null {
  if (!body || typeof body !== 'object') {
    throw new Error('Session lookup returned an invalid body');
  }
  const user = Reflect.get(body, 'user');
  if (!user || typeof user !== 'object') return null;

  const id = Reflect.get(user, 'id');
  const name = Reflect.get(user, 'name');
  const email = Reflect.get(user, 'email');
  const role = Reflect.get(user, 'role');
  if (
    typeof id !== 'string' ||
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    (role !== 'organizer' && role !== 'participant')
  ) {
    throw new Error('Session lookup returned an invalid principal');
  }

  return { id, name, email, role };
}
