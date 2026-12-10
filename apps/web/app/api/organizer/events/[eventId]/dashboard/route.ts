import { GET as proxyGet } from '../../../../[...path]/route';

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function GET(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { eventId } = await context.params;
  return proxyGet(request, {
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
