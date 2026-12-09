export type EventStatus = 'draft' | 'published' | 'cancelled';

export type OrganizerEvent = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  capacity: number;
  occupiedSeats: number;
  availableSeats: number;
  priceCents: number;
  status: EventStatus;
  managementUrl: string;
};

export type PublicEvent = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  priceCents: number;
  availableSeats: number;
};

export type CreateEventInput = {
  name: string;
  startsAt: string;
  location: string;
  capacity: number;
  priceCents: number;
};

export type UpdateEventInput = Partial<CreateEventInput>;

export class EventApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly fields: Record<string, string> = {},
    public readonly minCapacity?: number,
  ) {
    super(code);
    this.name = 'EventApiError';
  }
}

export async function createEvent(
  input: CreateEventInput,
): Promise<OrganizerEvent> {
  return requestEventApi('/api/organizer/events', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateEvent(
  eventId: string,
  input: UpdateEventInput,
): Promise<OrganizerEvent> {
  return requestEventApi(
    `/api/organizer/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
}

export async function publishEvent(
  eventId: string,
): Promise<OrganizerEvent> {
  return requestEventApi(
    `/api/organizer/events/${encodeURIComponent(eventId)}/publish`,
    { method: 'POST' },
  );
}

export function readPublicEvents(body: unknown): PublicEvent[] {
  if (!Array.isArray(body)) {
    throw new EventApiError(502, 'invalid_backend_response');
  }
  return body.map(readPublicEvent);
}

function readPublicEvent(body: unknown): PublicEvent {
  if (!body || typeof body !== 'object') {
    throw new EventApiError(502, 'invalid_backend_response');
  }

  const id = Reflect.get(body, 'id');
  const name = Reflect.get(body, 'name');
  const startsAt = Reflect.get(body, 'startsAt');
  const location = Reflect.get(body, 'location');
  const priceCents = Reflect.get(body, 'priceCents');
  const availableSeats = Reflect.get(body, 'availableSeats');
  if (
    typeof id !== 'string' ||
    typeof name !== 'string' ||
    typeof startsAt !== 'string' ||
    typeof location !== 'string' ||
    typeof priceCents !== 'number' ||
    typeof availableSeats !== 'number'
  ) {
    throw new EventApiError(502, 'invalid_backend_response');
  }

  return { id, name, startsAt, location, priceCents, availableSeats };
}

async function requestEventApi<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    cache: 'no-store',
    headers,
  });
  const body: unknown = await response.json();
  if (!response.ok) throw toEventApiError(response.status, body);
  return body as T;
}

export function toEventApiError(
  status: number,
  body: unknown,
): EventApiError {
  if (!body || typeof body !== 'object') {
    return new EventApiError(status, 'internal_error');
  }

  const code = Reflect.get(body, 'error');
  const fields = Reflect.get(body, 'fields');
  const minCapacity = Reflect.get(body, 'minCapacity');
  return new EventApiError(
    status,
    typeof code === 'string' ? code : 'internal_error',
    isStringRecord(fields) ? fields : {},
    typeof minCapacity === 'number' ? minCapacity : undefined,
  );
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object') return false;
  return Object.values(value).every((item) => typeof item === 'string');
}
