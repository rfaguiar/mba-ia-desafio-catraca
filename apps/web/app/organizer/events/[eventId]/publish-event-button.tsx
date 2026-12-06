'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { publishEvent } from '../../../../lib/event-api';
import { publicationErrorMessage } from '../../../../lib/event-publication';

type PublishEventButtonProps = {
  eventId: string;
};

export function PublishEventButton({ eventId }: PublishEventButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState('');

  function handlePublish(): void {
    setMessage('');
    startTransition(async () => {
      try {
        await publishEvent(eventId);
        router.refresh();
      } catch (error) {
        setMessage(publicationErrorMessage(error));
      }
    });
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
