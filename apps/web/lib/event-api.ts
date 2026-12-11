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
  cancelledAt: string | null;
  refundedCount: number;
  revenueCents?: number;
  isEditable: boolean;
  isPublishable: boolean;
  canSell: boolean;
  canCheckIn: boolean;
};

export type CancelEventOutput = {
  eventId: string;
  status: 'cancelled';
  cancelledAt: string;
  refundedCount: number;
  cancelledCount: number;
  availableSeats: 0;
  revenueCents: 0;
  idempotent: boolean;
};

export type PublicEvent = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  priceCents: number;
  availableSeats: number;
  status?: EventStatus;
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

export async function checkInProbe(
  eventId: string,
  code: string,
): Promise<string> {
  const response = await fetch(
    `/api/f08/events/${encodeURIComponent(eventId)}/check-in-probe`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    },
  );
  const body = await response.json() as { message?: unknown };
  const allowedDecision =
    response.ok || response.status === 409 || response.status === 422;
  if (
    !allowedDecision ||
    typeof body.message !== 'string' ||
    body.message.trim().length === 0
  ) {
    throw new EventApiError(response.status, 'invalid_backend_response');
  }
  return body.message;
}

export async function cancelEvent(
  eventId: string,
): Promise<CancelEventOutput> {
  const body = await requestEventApi<unknown>(
    `/api/organizer/events/${encodeURIComponent(eventId)}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({ confirmed: true }),
    },
  );
  return readCancelEventOutput(body);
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
  const status = Reflect.get(body, 'status');
  if (
    typeof id !== 'string' ||
    typeof name !== 'string' ||
    typeof startsAt !== 'string' ||
    typeof location !== 'string' ||
    typeof priceCents !== 'number' ||
    typeof availableSeats !== 'number' ||
    (status !== undefined && !isEventStatus(status))
  ) {
    throw new EventApiError(502, 'invalid_backend_response');
  }

  return {
    id,
    name,
    startsAt,
    location,
    priceCents,
    availableSeats,
    ...(status === undefined ? {} : { status }),
  };
}

function readCancelEventOutput(body: unknown): CancelEventOutput {
  if (!body || typeof body !== 'object') {
    throw new EventApiError(502, 'invalid_backend_response');
  }

  const eventId = Reflect.get(body, 'eventId');
  const status = Reflect.get(body, 'status');
  const cancelledAt = Reflect.get(body, 'cancelledAt');
  const refundedCount = Reflect.get(body, 'refundedCount');
  const cancelledCount = Reflect.get(body, 'cancelledCount');
  const availableSeats = Reflect.get(body, 'availableSeats');
  const revenueCents = Reflect.get(body, 'revenueCents');
  const idempotent = Reflect.get(body, 'idempotent');

  if (
    typeof eventId !== 'string' ||
    status !== 'cancelled' ||
    typeof cancelledAt !== 'string' ||
    Number.isNaN(Date.parse(cancelledAt)) ||
    !isNonNegativeInteger(refundedCount) ||
    !isNonNegativeInteger(cancelledCount) ||
    availableSeats !== 0 ||
    revenueCents !== 0 ||
    typeof idempotent !== 'boolean'
  ) {
    throw new EventApiError(502, 'invalid_backend_response');
  }

  return {
    eventId,
    status,
    cancelledAt,
    refundedCount,
    cancelledCount,
    availableSeats,
    revenueCents,
    idempotent,
  };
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

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0;
}

function isEventStatus(value: unknown): value is EventStatus {
  return value === 'draft' ||
    value === 'published' ||
    value === 'cancelled';
}
