'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  EventApiError,
  createEvent,
} from '../../../../lib/event-api';
import {
  buildCreateEventInput,
  EventFormError,
  type EventFormValues,
} from '../../../../lib/event-form';

const initialValues: EventFormValues = {
  name: '',
  startsAt: '',
  location: '',
  capacity: '',
  price: '',
};

export function CreateEventForm() {
  const router = useRouter();
  const [values, setValues] = useState(initialValues);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFields({});
    setMessage('');
    setPending(true);

    try {
      const created = await createEvent(buildCreateEventInput(values));
      router.push(created.managementUrl);
      router.refresh();
    } catch (error) {
      if (error instanceof EventFormError) {
        setFields(error.fields);
      } else if (error instanceof EventApiError) {
        setFields(
          error.code === 'event_start_not_in_future'
            ? { startsAt: 'Use uma data futura para o início do evento.' }
            : toFormFields(error.fields),
        );
        setMessage(createErrorMessage(error.code));
      } else {
        setMessage('Não foi possível criar o evento. Tente novamente.');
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
    <section className="event-form-card" aria-labelledby="create-event-title">
      <h2 id="create-event-title">Novo evento</h2>
      <p>Crie um rascunho. A publicação será uma ação separada.</p>
      <form className="auth-form event-form" onSubmit={handleSubmit} noValidate>
        <EventField
          id="event-name"
          name="name"
          label="Nome"
          value={values.name}
          error={fields.name}
          required
          onChange={(value) => updateValue('name', value)}
        />
        <EventField
          id="event-start"
          name="startsAt"
          label="Início"
          type="datetime-local"
          value={values.startsAt}
          error={fields.startsAt}
          required
          onChange={(value) => updateValue('startsAt', value)}
        />
        <EventField
          id="event-location"
          name="location"
          label="Local"
          value={values.location}
          error={fields.location}
          required
          onChange={(value) => updateValue('location', value)}
        />
        <EventField
          id="event-capacity"
          name="capacity"
          label="Lotação"
          type="number"
          value={values.capacity}
          error={fields.capacity}
          min={1}
          step={1}
          required
          onChange={(value) => updateValue('capacity', value)}
        />
        <EventField
          id="event-price"
          name="price"
          label="Preço em reais"
          inputMode="decimal"
          value={values.price}
          error={fields.price}
          placeholder="100,00"
          required
          onChange={(value) => updateValue('price', value)}
        />
        {message ? (
          <p className="form-error" role="alert">
            {message}
          </p>
        ) : null}
        <button type="submit" disabled={pending}>
          {pending ? 'Criando…' : 'Criar evento'}
        </button>
      </form>
    </section>
  );
}

type EventFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  error: string | undefined;
  type?: string;
  inputMode?: 'decimal';
  min?: number;
  step?: number;
  placeholder?: string;
  required?: boolean;
  onChange: (value: string) => void;
};

function EventField({
  error,
  id,
  label,
  onChange,
  ...props
}: EventFieldProps) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        {...props}
        id={id}
        value={props.value}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <span className="field-error" id={`${id}-error`}>
          {error}
        </span>
      ) : null}
    </>
  );
}

function createErrorMessage(code: string): string {
  if (code === 'invalid_request') {
    return 'Confira os campos destacados e tente novamente.';
  }
  if (code === 'event_start_not_in_future') {
    return 'O início do evento precisa ser uma data futura.';
  }
  return 'Não foi possível criar o evento. Tente novamente.';
}

function toFormFields(
  fields: Record<string, string>,
): Record<string, string> {
  const mapped = { ...fields };
  if (mapped.priceCents) {
    mapped.price = mapped.priceCents;
    delete mapped.priceCents;
  }
  return mapped;
}
