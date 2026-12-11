'use client';

import { useState, type FormEvent } from 'react';
import { checkInProbe } from '../../../../lib/event-api';

type CancelledCheckInProbeProps = {
  eventId: string;
  available: boolean;
};

export function CancelledCheckInProbe({
  eventId,
  available,
}: CancelledCheckInProbeProps) {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code') ?? '');
    setPending(true);
    try {
      setMessage(await checkInProbe(eventId, code));
    } finally {
      setPending(false);
    }
  }

  if (!available) return null;

  return (
    <form
      className="cancelled-check-in-probe"
      aria-label="Teste de check-in"
      onSubmit={submit}
    >
      <label>
        Código do ingresso
        <input name="code" type="text" required />
      </label>
      <button type="submit" disabled={pending}>
        Verificar check-in
      </button>
      {message ? <p role="alert">{message}</p> : null}
    </form>
  );
}
