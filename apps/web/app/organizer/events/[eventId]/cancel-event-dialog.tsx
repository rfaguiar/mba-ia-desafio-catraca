'use client';

import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmationRef = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (!dialog) return;

    dialog.showModal();
    confirmationRef.current?.focus();

    return () => {
      if (dialog.open) dialog.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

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

  function handleCloseClick(): void {
    if (pending) return;
    dialogRef.current?.close();
  }

  function handleBackdropClick(
    event: MouseEvent<HTMLDialogElement>,
  ): void {
    if (event.target === event.currentTarget) handleCloseClick();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key !== 'Escape') return;
    if (pending) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      className="cancel-event-dialog"
      aria-labelledby="cancel-event-title"
      aria-describedby="cancel-event-description"
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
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
          <button ref={confirmationRef} type="submit" disabled={pending}>
            {pending ? 'Cancelando…' : 'Confirmar cancelamento'}
          </button>
          <button type="button" disabled={pending} onClick={handleCloseClick}>
            Voltar
          </button>
        </div>
      </form>
    </dialog>
  );
}

function cancellationErrorMessage(error: unknown): string {
  if (error instanceof EventApiError && error.code === 'event_not_operable') {
    return 'Este evento não pode mais ser cancelado.';
  }
  return 'Não foi possível cancelar o evento. Tente novamente.';
}
