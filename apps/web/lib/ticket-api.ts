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

export type ParticipantTicket = {
  ticketId: string;
  code: string;
  status: TicketStatus;
  priceCents: number;
  createdAt: string;
  event: {
    id: string;
    name: string;
    startsAt: string;
    location: string;
  };
};

export type ParticipantTicketList = {
  tickets: ParticipantTicket[];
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
    throw ticketApiErrorFromBody(response.status, body);
  }
  if (response.status !== 202) {
    throw new TicketApiError(502, 'invalid_backend_response');
  }
  return readCreatedTicketPurchase(body);
}

export async function getTicketPurchase(
  ticketId: string,
): Promise<TicketPurchase> {
  const response = await fetch(
    `/api/tickets/${encodeURIComponent(ticketId)}`,
    {
      credentials: 'same-origin',
      cache: 'no-store',
    },
  );
  const body = await readJson(response);
  if (!response.ok) {
    throw ticketApiErrorFromBody(response.status, body);
  }
  return readTicketPurchase(body);
}

export async function listParticipantTickets(): Promise<ParticipantTicketList> {
  const response = await fetch('/api/me/tickets', {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const body = await readJson(response);
  if (!response.ok) {
    throw ticketApiErrorFromBody(response.status, body);
  }
  return parseParticipantTicketList(body);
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

function readCreatedTicketPurchase(body: unknown): TicketPurchase {
  const ticket = readTicketPurchase(body);
  if (ticket.status !== 'pending' || ticket.checkedIn) {
    throw new TicketApiError(502, 'invalid_backend_response');
  }
  return ticket;
}

export function parseParticipantTicketList(
  body: unknown,
): ParticipantTicketList {
  if (!body || typeof body !== 'object') {
    throw new TicketApiError(502, 'invalid_backend_response');
  }
  const tickets = Reflect.get(body, 'tickets');
  if (!Array.isArray(tickets)) {
    throw new TicketApiError(502, 'invalid_backend_response');
  }
  return {
    tickets: tickets.map(readParticipantTicket),
  };
}

function readParticipantTicket(body: unknown): ParticipantTicket {
  if (!body || typeof body !== 'object') {
    throw new TicketApiError(502, 'invalid_backend_response');
  }

  const ticketId = Reflect.get(body, 'ticketId');
  const code = Reflect.get(body, 'code');
  const status = Reflect.get(body, 'status');
  const priceCents = Reflect.get(body, 'priceCents');
  const createdAt = Reflect.get(body, 'createdAt');
  const event = Reflect.get(body, 'event');
  if (
    typeof ticketId !== 'string' ||
    typeof code !== 'string' ||
    !isTicketStatus(status) ||
    typeof priceCents !== 'number' ||
    typeof createdAt !== 'string' ||
    !event ||
    typeof event !== 'object'
  ) {
    throw new TicketApiError(502, 'invalid_backend_response');
  }

  const eventId = Reflect.get(event, 'id');
  const eventName = Reflect.get(event, 'name');
  const startsAt = Reflect.get(event, 'startsAt');
  const location = Reflect.get(event, 'location');
  if (
    typeof eventId !== 'string' ||
    typeof eventName !== 'string' ||
    typeof startsAt !== 'string' ||
    typeof location !== 'string'
  ) {
    throw new TicketApiError(502, 'invalid_backend_response');
  }

  return {
    ticketId,
    code,
    status,
    priceCents,
    createdAt,
    event: {
      id: eventId,
      name: eventName,
      startsAt,
      location,
    },
  };
}

export function ticketApiErrorFromBody(
  status: number,
  body: unknown,
): TicketApiError {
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
