import { backendUrl, isAllowedWebHost } from '../../../lib/backend';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

const forwardedRequestHeaders = [
  'accept',
  'content-language',
  'content-type',
  'if-match',
  'if-none-match',
  'origin',
  'referer',
  'x-csrf-token',
] as const;

const forwardedResponseHeaders = [
  'cache-control',
  'content-language',
  'content-type',
  'location',
  'www-authenticate',
  'x-foundation-session-forwarded',
] as const;

const MAX_REQUEST_BODY_BYTES = 1024 * 1024;

export function GET(request: Request, context: RouteContext): Promise<Response> {
  return proxyRequest(request, context);
}

export function HEAD(request: Request, context: RouteContext): Promise<Response> {
  return proxyRequest(request, context);
}

export function POST(request: Request, context: RouteContext): Promise<Response> {
  return proxyRequest(request, context);
}

export function PUT(request: Request, context: RouteContext): Promise<Response> {
  return proxyRequest(request, context);
}

export function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return proxyRequest(request, context);
}

export function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return proxyRequest(request, context);
}

export function OPTIONS(request: Request, context: RouteContext): Promise<Response> {
  return proxyRequest(request, context);
}

async function proxyRequest(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  if (!isAllowedWebHost(request.headers.get('host'))) {
    return Response.json({ error: 'host_not_allowed' }, { status: 403 });
  }

  const { path } = await context.params;
  if (path.some((segment) => segment === '.' || segment === '..')) {
    return Response.json({ error: 'invalid_path' }, { status: 400 });
  }

  const requestUrl = new URL(request.url);
  const targetPath = `api/${path.map(encodeURIComponent).join('/')}`;
  let target: URL;

  try {
    target = backendUrl(targetPath, requestUrl.search);
  } catch {
    return Response.json({ error: 'backend_configuration_error' }, { status: 500 });
  }

  const headers = copyRequestHeaders(request.headers);
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const declaredLength = Number.parseInt(
    request.headers.get('content-length') ?? '',
    10,
  );
  if (
    Number.isSafeInteger(declaredLength) &&
    declaredLength > MAX_REQUEST_BODY_BYTES
  ) {
    return Response.json({ error: 'payload_too_large' }, { status: 413 });
  }

  try {
    const body = hasBody ? await readBoundedBody(request) : null;
    if (body === null && hasBody) {
      return Response.json({ error: 'payload_too_large' }, { status: 413 });
    }

    const response = await fetch(target, {
      method: request.method,
      headers,
      redirect: 'manual',
      cache: 'no-store',
      ...(hasBody && body !== null ? { body } : {}),
    });

    return proxyResponse(response, target);
  } catch {
    return Response.json({ error: 'backend_unavailable' }, { status: 502 });
  }
}

async function readBoundedBody(request: Request): Promise<ArrayBuffer | null> {
  const reader = request.body?.getReader();
  if (!reader) return new ArrayBuffer(0);

  const chunks: Uint8Array[] = [];
  let length = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_REQUEST_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body.buffer;
}

function copyRequestHeaders(source: Headers): Headers {
  const headers = new Headers();

  for (const name of forwardedRequestHeaders) {
    const value = source.get(name);
    if (value) headers.set(name, value);
  }

  const sessionCookie = readSessionCookie(source.get('cookie'));
  if (sessionCookie) headers.set('cookie', sessionCookie);

  return headers;
}

function readSessionCookie(cookie: string | null): string | null {
  if (!cookie) return null;

  for (const part of cookie.split(';')) {
    const trimmed = part.trim();
    if (!trimmed.startsWith('catraca_session=')) continue;
    const value = trimmed.slice('catraca_session='.length);
    return value ? `catraca_session=${value}` : null;
  }

  return null;
}

function proxyResponse(source: Response, backendRequestUrl: URL): Response {
  const location = source.headers.get('location');
  const safeLocation = location
    ? webLocation(location, backendRequestUrl)
    : null;
  if (location && safeLocation === null) {
    return Response.json(
      { error: 'backend_redirect_not_allowed' },
      { status: 502 },
    );
  }

  const headers = new Headers();

  for (const name of forwardedResponseHeaders) {
    const value = source.headers.get(name);
    if (!value) continue;
    headers.set(
      name,
      name === 'location' && safeLocation !== null ? safeLocation : value,
    );
  }

  const responseHeaders = source.headers as Headers & {
    getSetCookie?: () => string[];
  };
  for (const cookie of responseHeaders.getSetCookie?.() ?? []) {
    headers.append('set-cookie', cookie);
  }

  if (!responseHeaders.getSetCookie) {
    const cookie = source.headers.get('set-cookie');
    if (cookie) headers.append('set-cookie', cookie);
  }

  const body = source.status === 204 || source.status === 304 ? null : source.body;
  return new Response(body, {
    status: source.status,
    statusText: source.statusText,
    headers,
  });
}

function webLocation(
  location: string,
  backendRequestUrl: URL,
): string | null {
  const rawBackendUrl = process.env['BFF_BACKEND_URL'];
  const rawWebUrl = process.env['WEB_BASE_URL'];
  if (!rawBackendUrl || !rawWebUrl) return null;

  const backend = new URL(rawBackendUrl);
  const web = new URL(rawWebUrl);
  const target = new URL(location, backendRequestUrl);
  if (!['http:', 'https:'].includes(target.protocol)) return null;
  if (target.origin !== backend.origin && target.origin !== web.origin) return null;
  const path = `${target.pathname}${target.search}${target.hash}`;
  if (!path.startsWith('/') || path.startsWith('//')) return null;
  return path;
}
