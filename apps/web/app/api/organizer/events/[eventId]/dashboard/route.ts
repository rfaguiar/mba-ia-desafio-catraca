import { GET as proxyGet } from '../../../../[...path]/route';

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function GET(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { eventId } = await context.params;
  const headers = new Headers(request.headers);
  const webOrigin = process.env['WEB_BASE_URL'];
  if (!headers.has('origin') && webOrigin) {
    headers.set('origin', new URL(webOrigin).origin);
  }
  const sameOriginRequest = new Request(request, { headers });
  return proxyGet(sameOriginRequest, {
    params: Promise.resolve({
      path: [
        'organizer',
        'events',
        eventId,
        'dashboard',
      ],
    }),
  });
}
