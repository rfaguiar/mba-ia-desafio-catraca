export type SessionCookieOptions = {
  name: string;
  maxAgeSeconds: number;
  secure: boolean;
};

export function readSessionCookie(
  cookieHeader: string | string[] | undefined,
  name: string,
): string | null {
  const cookies = Array.isArray(cookieHeader)
    ? cookieHeader.join('; ')
    : cookieHeader;
  if (!cookies) return null;

  const prefix = `${name}=`;
  const entry = cookies
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix));
  return entry ? entry.slice(prefix.length) : null;
}

export function createSessionCookie(
  token: string,
  options: SessionCookieOptions,
): string {
  return `${options.name}=${token}; Max-Age=${options.maxAgeSeconds}; Path=/; HttpOnly; SameSite=Lax${options.secure ? '; Secure' : ''}`;
}

export function clearSessionCookie(options: SessionCookieOptions): string {
  return `${options.name}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${options.secure ? '; Secure' : ''}`;
}
