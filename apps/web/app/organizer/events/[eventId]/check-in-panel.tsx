'use client';

import { type FormEvent, useEffect, useState } from 'react';
import type { OperationalPanel } from '../../../../lib/operational-panel-api';
import { OperationalCounters } from './operational-counters';

type CheckInPanelProps = {
  eventId: string;
  initialDashboard: OperationalPanel;
};

type CheckInResponse = {
  message?: string;
  dashboard?: OperationalPanel;
};

export function CheckInPanel({
  eventId,
  initialDashboard,
}: CheckInPanelProps) {
  const [dashboard, setDashboard] = useState(initialDashboard);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setDashboard(initialDashboard);
  }, [initialDashboard]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setMessage('');
    try {
      const response = await fetch(
        `/api/organizer/events/${encodeURIComponent(eventId)}/check-ins`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code }),
        },
      );
      const body = await response.json() as CheckInResponse;
      if (typeof body.message === 'string') setMessage(body.message);
      else setMessage('Não foi possível realizar o check-in');
      if (response.ok && body.dashboard) {
        setDashboard(body.dashboard);
      }
    } catch {
      setMessage('Não foi possível realizar o check-in');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <OperationalCounters dashboard={dashboard} />
      {dashboard.eventStatus === 'cancelled' ? (
        <p role="alert">Evento cancelado</p>
      ) : (
        <>
          <form onSubmit={handleSubmit}>
            <label htmlFor="ticket-code">Código do ingresso</label>
            <input
              id="ticket-code"
              name="code"
              minLength={1}
              maxLength={32}
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <button type="submit" disabled={submitting}>
              {submitting ? 'Verificando…' : 'Realizar check-in'}
            </button>
          </form>
          {message ? <p role="status">{message}</p> : null}
        </>
      )}
    </div>
  );
}
