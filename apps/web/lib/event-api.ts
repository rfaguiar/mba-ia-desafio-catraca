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

async function requestEventApi<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'content-type': 'application/json',
      ...init.headers,
    },
  });
  const body: unknown = await response.json();
  if (!response.ok) throw toEventApiError(response.status, body);
  return body as T;
}

function toEventApiError(status: number, body: unknown): EventApiError {
  if (!body || typeof body !== 'object') {
    return new EventApiError(status, 'internal_error');
  }

  const code = Reflect.get(body, 'error');
  const fields = Reflect.get(body, 'fields');
  return new EventApiError(
    status,
    typeof code === 'string' ? code : 'internal_error',
    isStringRecord(fields) ? fields : {},
  );
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object') return false;
  return Object.values(value).every((item) => typeof item === 'string');
}
