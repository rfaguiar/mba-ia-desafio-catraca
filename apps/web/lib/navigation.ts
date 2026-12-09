const LOCAL_ORIGIN = 'http://local.catraca';

export function authenticationPath(
  route: '/login' | '/register',
  destination: string,
): string {
  const safeDestination = safeLocalDestination(destination);
  return `${route}?next=${encodeURIComponent(safeDestination)}`;
}

export function safeLocalDestination(
  value: string | string[] | undefined,
  fallback = '/',
): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return fallback;
  if (raw.includes('\\')) return fallback;

  try {
    const destination = new URL(raw, LOCAL_ORIGIN);
    if (destination.origin !== LOCAL_ORIGIN) return fallback;
    if (
      !destination.pathname.startsWith('/') ||
      destination.pathname.startsWith('//')
    ) {
      return fallback;
    }

    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return fallback;
  }
}
