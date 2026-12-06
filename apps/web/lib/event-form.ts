import type {
  CreateEventInput,
  OrganizerEvent,
  UpdateEventInput,
} from './event-api';

export type EventFormValues = {
  name: string;
  startsAt: string;
  location: string;
  capacity: string;
  price: string;
};

export class EventFormError extends Error {
  constructor(public readonly fields: Record<string, string>) {
    super('invalid_event_form');
    this.name = 'EventFormError';
  }
}

export function buildCreateEventInput(
  values: EventFormValues,
): CreateEventInput {
  const fields: Record<string, string> = {};
  const name = values.name.trim();
  const location = values.location.trim();
  const capacity = readCapacity(values.capacity, fields);
  const priceCents = readPrice(values.price, fields);
  const startsAt = readStart(values.startsAt, fields);

  if (name.length < 2 || name.length > 120) {
    fields.name = 'Informe um nome entre 2 e 120 caracteres.';
  }
  if (location.length < 2 || location.length > 300) {
    fields.location = 'Informe um local entre 2 e 300 caracteres.';
  }
  if (Object.keys(fields).length > 0) throw new EventFormError(fields);

  return {
    name,
    startsAt,
    location,
    capacity,
    priceCents,
  };
}

export function buildEditEventInput(
  values: EventFormValues,
  originalStart?: {
    formValue: string;
    isoValue: string;
  },
): UpdateEventInput {
  const input = buildCreateEventInput(values);
  if (
    originalStart &&
    values.startsAt === originalStart.formValue
  ) {
    input.startsAt = originalStart.isoValue;
  }
  return input;
}

export function eventToFormValues(
  event: Pick<
    OrganizerEvent,
    'name' | 'startsAt' | 'location' | 'capacity' | 'priceCents'
  >,
): EventFormValues {
  return {
    name: event.name,
    startsAt: toDateTimeLocalValue(event.startsAt),
    location: event.location,
    capacity: String(event.capacity),
    price: formatPriceCents(event.priceCents),
  };
}

function readStart(
  value: string,
  fields: Record<string, string>,
): string {
  if (!value) {
    fields.startsAt = 'Informe o início do evento.';
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    fields.startsAt = 'Informe uma data e hora válidas.';
    return '';
  }
  return date.toISOString();
}

function readCapacity(
  value: string,
  fields: Record<string, string>,
): number {
  if (!/^\d+$/.test(value)) {
    fields.capacity = 'Informe uma lotação inteira a partir de 1.';
    return 0;
  }

  const capacity = Number(value);
  if (
    !Number.isSafeInteger(capacity) ||
    capacity < 1 ||
    capacity > 2_147_483_647
  ) {
    fields.capacity = 'Informe uma lotação inteira a partir de 1.';
    return 0;
  }
  return capacity;
}

function readPrice(
  value: string,
  fields: Record<string, string>,
): number {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    fields.price =
      value.startsWith('-')
        ? 'Informe um preço maior que zero.'
        : 'Informe um preço com até duas casas decimais.';
    return 0;
  }

  const [whole = '0', fraction = ''] = normalized.split('.');
  const cents = Number(`${whole}${fraction.padEnd(2, '0')}`);
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 2_147_483_647) {
    fields.price = 'Informe um preço maior que zero.';
    return 0;
  }
  return cents;
}

function formatPriceCents(cents: number): string {
  return `${Math.trunc(cents / 100)},${String(cents % 100).padStart(2, '0')}`;
}

function toDateTimeLocalValue(value: string): string {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
