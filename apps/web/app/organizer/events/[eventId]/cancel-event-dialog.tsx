'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { cancelEvent, EventApiError } from '../../../../lib/event-api';

type CancelEventDialogProps = {
  eventId: string;
  managementUrl: string;
  onClose: () => void;
};

export function CancelEventDialog({
  eventId,
  managementUrl,
  onClose,
}: CancelEventDialogProps) {
  const router = useRouter();
  const requestPending = useRef(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (requestPending.current) return;
    requestPending.current = true;
    setPending(true);
    setMessage('');

    try {
      await cancelEvent(eventId);
      router.replace(managementUrl);
      router.refresh();
    } catch (error) {
      requestPending.current = false;
      setPending(false);
      setMessage(cancellationErrorMessage(error));
    }
  }

  return (
    <div
      className="cancel-event-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-event-title"
      aria-describedby="cancel-event-description"
    >
      <h2 id="cancel-event-title">Cancelar evento?</h2>
      <p id="cancel-event-description">
        Esta ação é irreversível. O evento deixará de aceitar compras e todos
        os ingressos elegíveis serão cancelados ou estornados.
      </p>
      <form onSubmit={handleSubmit}>
        {message ? (
          <p className="form-error" role="alert">
            {message}
          </p>
        ) : null}
        <div className="cancel-event-actions">
          <button type="submit" disabled={pending}>
            {pending ? 'Cancelando…' : 'Confirmar cancelamento'}
          </button>
          <button type="button" disabled={pending} onClick={onClose}>
            Voltar
          </button>
        </div>
      </form>
    </div>
  );
}

function cancellationErrorMessage(error: unknown): string {
  if (error instanceof EventApiError && error.code === 'event_not_operable') {
    return 'Este evento não pode mais ser cancelado.';
  }
  return 'Não foi possível cancelar o evento. Tente novamente.';
}
