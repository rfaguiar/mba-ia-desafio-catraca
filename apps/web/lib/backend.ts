export function backendUrl(path: string, search: string): URL {
  const rawBaseUrl = process.env['BFF_BACKEND_URL'];
  if (!rawBaseUrl) {
    throw new Error('BFF_BACKEND_URL is required');
  }

  const baseUrl = new URL(rawBaseUrl);
  if (!['http:', 'https:'].includes(baseUrl.protocol)) {
    throw new Error('BFF_BACKEND_URL must use HTTP or HTTPS');
  }

  const url = new URL(path, ensureTrailingSlash(baseUrl));
  url.search = search;
  return url;
}

export function isAllowedWebHost(requestHost: string | null): boolean {
  const rawWebUrl = process.env['WEB_BASE_URL'];
  if (!requestHost || !rawWebUrl) return false;

  return requestHost.toLowerCase() === new URL(rawWebUrl).host.toLowerCase();
}

function ensureTrailingSlash(url: URL): URL {
  const normalized = new URL(url);
  if (!normalized.pathname.endsWith('/')) {
    normalized.pathname += '/';
  }
  return normalized;
}
