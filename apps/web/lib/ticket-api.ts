export type TicketStatus =
  | 'pending'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'refunded';

export type TicketPurchase = {
  ticketId: string;
  code: string;
  eventId: string;
  status: TicketStatus;
  checkedIn: boolean;
  priceCents: number;
  createdAt: string;
};

export class TicketApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(code);
    this.name = 'TicketApiError';
  }
}

export async function purchaseTicket(
  eventId: string,
  cardNumber: string,
): Promise<TicketPurchase> {
  const response = await fetch(
    `/api/events/${encodeURIComponent(eventId)}/purchases`,
    {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cardNumber }),
    },
  );
  const body = await readJson(response);
  if (!response.ok) {
    throw readApiError(response.status, body);
  }
  return readTicketPurchase(body);
}

export async function getTicketPurchase(
  ticketId: string,
): Promise<TicketPurchase> {
  const response = await fetch(
    `/api/f04/tickets/${encodeURIComponent(ticketId)}`,
    {
      credentials: 'same-origin',
      cache: 'no-store',
    },
  );
  const body = await readJson(response);
  if (!response.ok) {
    throw readApiError(response.status, body);
  }
  return readTicketPurchase(body);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new TicketApiError(
      response.ok ? 502 : response.status,
      response.ok ? 'invalid_backend_response' : 'internal_error',
    );
  }
}

function readTicketPurchase(body: unknown): TicketPurchase {
  if (!body || typeof body !== 'object') {
    throw new TicketApiError(502, 'invalid_backend_response');
  }

  const ticketId = Reflect.get(body, 'ticketId');
  const code = Reflect.get(body, 'code');
  const eventId = Reflect.get(body, 'eventId');
  const status = Reflect.get(body, 'status');
  const checkedIn = Reflect.get(body, 'checkedIn');
  const priceCents = Reflect.get(body, 'priceCents');
  const createdAt = Reflect.get(body, 'createdAt');
  if (
    typeof ticketId !== 'string' ||
    typeof code !== 'string' ||
    typeof eventId !== 'string' ||
    !isTicketStatus(status) ||
    typeof checkedIn !== 'boolean' ||
    typeof priceCents !== 'number' ||
    typeof createdAt !== 'string'
  ) {
    throw new TicketApiError(502, 'invalid_backend_response');
  }

  return {
    ticketId,
    code,
    eventId,
    status,
    checkedIn,
    priceCents,
    createdAt,
  };
}

function readApiError(status: number, body: unknown): TicketApiError {
  const code =
    body && typeof body === 'object' ? Reflect.get(body, 'error') : undefined;
  return new TicketApiError(
    status,
    typeof code === 'string' ? code : 'internal_error',
  );
}

function isTicketStatus(value: unknown): value is TicketStatus {
  return (
    value === 'pending' ||
    value === 'confirmed' ||
    value === 'declined' ||
    value === 'cancelled' ||
    value === 'refunded'
  );
}
