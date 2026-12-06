'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  EventApiError,
  type OrganizerEvent,
  updateEvent,
} from '../../../../lib/event-api';
import {
  buildEditEventInput,
  EventFormError,
  eventToFormValues,
  type EventFormValues,
} from '../../../../lib/event-form';
import { EventField } from './event-field';
import { toFormFields } from './form-errors';

type EditEventFormProps = {
  event: OrganizerEvent;
};

export function EditEventForm({ event }: EditEventFormProps) {
  const router = useRouter();
  const [initialValues] = useState(() => eventToFormValues(event));
  const [values, setValues] = useState(initialValues);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(
    submitEvent: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    submitEvent.preventDefault();
    setFields({});
    setMessage('');
    setPending(true);

    try {
      await updateEvent(
        event.id,
        buildEditEventInput(values, {
          formValue: initialValues.startsAt,
          isoValue: event.startsAt,
        }),
      );
      router.replace(event.managementUrl);
      router.refresh();
    } catch (error) {
      if (error instanceof EventFormError) {
        setFields(error.fields);
      } else if (error instanceof EventApiError) {
        setFields(editErrorFields(error));
        setMessage(editErrorMessage(error));
      } else {
        setMessage('Não foi possível salvar o evento. Tente novamente.');
      }
    } finally {
      setPending(false);
    }
  }

  function updateValue(
    field: keyof EventFormValues,
    value: string,
  ): void {
    setValues((current) => ({ ...current, [field]: value }));
  }

  return (
    <section className="event-form-card" aria-labelledby="edit-event-title">
      <h2 id="edit-event-title">Editar evento</h2>
      <p>
        O evento possui {event.occupiedSeats} vaga
        {event.occupiedSeats === 1 ? '' : 's'} ocupada
        {event.occupiedSeats === 1 ? '' : 's'}.
      </p>
      <form className="auth-form event-form" onSubmit={handleSubmit} noValidate>
        <EventField
          id="edit-event-name"
          name="name"
          label="Nome"
          value={values.name}
          error={fields.name}
          required
          onChange={(value) => updateValue('name', value)}
        />
        <EventField
          id="edit-event-start"
          name="startsAt"
          label="Início"
          type="datetime-local"
          value={values.startsAt}
          error={fields.startsAt}
          required
          onChange={(value) => updateValue('startsAt', value)}
        />
        <EventField
          id="edit-event-location"
          name="location"
          label="Local"
          value={values.location}
          error={fields.location}
          required
          onChange={(value) => updateValue('location', value)}
        />
        <EventField
          id="edit-event-capacity"
          name="capacity"
          label="Lotação"
          type="number"
          min={event.occupiedSeats}
          step={1}
          value={values.capacity}
          error={fields.capacity}
          required
          onChange={(value) => updateValue('capacity', value)}
        />
        <EventField
          id="edit-event-price"
          name="price"
          label="Preço em reais"
          inputMode="decimal"
          value={values.price}
          error={fields.price}
          required
          onChange={(value) => updateValue('price', value)}
        />
        {message ? (
          <p className="form-error" role="alert">
            {message}
          </p>
        ) : null}
        <div className="event-form-actions">
          <button type="submit" disabled={pending}>
            {pending ? 'Salvando…' : 'Salvar alterações'}
          </button>
          <Link href={event.managementUrl}>Cancelar</Link>
        </div>
      </form>
    </section>
  );
}

function editErrorFields(
  error: EventApiError,
): Record<string, string> {
  if (error.code === 'capacity_below_occupied' && error.minCapacity) {
    return { capacity: `A capacidade mínima é ${error.minCapacity}` };
  }
  if (error.code === 'event_start_not_in_future') {
    return { startsAt: 'Use uma data futura para o início do evento.' };
  }
  return toFormFields(error.fields);
}

function editErrorMessage(error: EventApiError): string {
  if (error.code === 'capacity_below_occupied') {
    return 'Corrija a capacidade mínima antes de salvar.';
  }
  if (error.code === 'event_start_not_in_future') {
    return 'O início do evento precisa ser uma data futura.';
  }
  if (error.code === 'event_not_operable') {
    return 'Este evento não pode mais ser editado.';
  }
  if (error.code === 'invalid_request') {
    return 'Confira os campos destacados e tente novamente.';
  }
  return 'Não foi possível salvar o evento. Tente novamente.';
}
