import { POST as proxyPost } from '../../../../[...path]/route';

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function POST(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { eventId } = await context.params;
  return proxyPost(request, {
    params: Promise.resolve({
      path: [
        'organizer',
        'events',
        eventId,
        'check-ins',
      ],
    }),
  });
}
