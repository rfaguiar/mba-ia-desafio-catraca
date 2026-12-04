const cookieName = 'catraca_session';
const cookieMaxAgeSeconds = 604_800;

export function readSessionCookie(
  cookieHeader: string | string[] | undefined,
): string | null {
  const cookies = Array.isArray(cookieHeader)
    ? cookieHeader.join('; ')
    : cookieHeader;
  if (!cookies) return null;

  const prefix = `${cookieName}=`;
  const entry = cookies
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix));
  return entry ? entry.slice(prefix.length) : null;
}

export function createSessionCookie(token: string): string {
  return `${cookieName}=${token}; Max-Age=${cookieMaxAgeSeconds}; Path=/; HttpOnly; SameSite=Lax`;
}

export function clearSessionCookie(): string {
  return `${cookieName}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`;
}
