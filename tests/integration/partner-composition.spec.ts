import { expect, test } from 'vitest';

const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const partnerApiKey = process.env['PARTNER_API_KEY'];
if (!partnerApiKey) {
  throw new Error('PARTNER_API_KEY is required for partner composition');
}

test('composes all partner routes in the production HTTP entrypoint', async () => {
  const [catalog, purchase, ticket] = await Promise.all([
    fetch(`${backendBaseUrl}/api/partner/events`, {
      headers: { 'x-api-key': partnerApiKey },
    }),
    fetch(
      `${backendBaseUrl}/api/partner/events/00000000-0000-4000-8000-000000000203/purchases`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': partnerApiKey,
        },
        body: JSON.stringify({
          buyerEmail: 'composition@example.com',
          cardNumber: '4000000000000001',
        }),
      },
    ),
    fetch(
      `${backendBaseUrl}/api/partner/tickets/00000000-0000-4000-8000-000000000211`,
      { headers: { 'x-api-key': partnerApiKey } },
    ),
  ]);

  expect(catalog.status).toBe(200);
  expect(await catalog.json()).toBeInstanceOf(Array);
  expect(purchase.status).toBe(404);
  expect(await purchase.json()).toEqual({ error: 'event_not_available' });
  expect(ticket.status).toBe(200);
  expect(await ticket.json()).toMatchObject({
    ticketId: '00000000-0000-4000-8000-000000000211',
  });
});
