'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EventApiError, publishEvent } from '../../../../lib/event-api';

type PublishEventButtonProps = {
  eventId: string;
};

export function PublishEventButton({ eventId }: PublishEventButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function handlePublish(): Promise<void> {
    setPending(true);
    setMessage('');
    try {
      await publishEvent(eventId);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof EventApiError &&
          error.code === 'event_not_operable'
          ? 'Este evento não pode mais ser publicado.'
          : 'Não foi possível publicar o evento. Tente novamente.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="event-publish-action">
      <button type="button" disabled={pending} onClick={handlePublish}>
        {pending ? 'Publicando…' : 'Publicar'}
      </button>
      {message ? (
        <p className="form-error" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  );
}
