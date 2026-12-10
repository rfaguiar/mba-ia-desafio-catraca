'use client';

import { useState } from 'react';
import { type OrganizerEvent } from '../../../../lib/event-api';
import { CancelEventDialog } from './cancel-event-dialog';

type EventManagementActionsProps = {
  event: Pick<OrganizerEvent, 'id' | 'managementUrl' | 'status'>;
};

export function EventManagementActions({
  event,
}: EventManagementActionsProps) {
  const [showCancellation, setShowCancellation] = useState(false);

  if (event.status !== 'published') return null;

  return (
    <div className="event-management-actions">
      <button type="button" onClick={() => setShowCancellation(true)}>
        Cancelar evento
      </button>
      {showCancellation ? (
        <CancelEventDialog
          eventId={event.id}
          managementUrl={event.managementUrl}
          onClose={() => setShowCancellation(false)}
        />
      ) : null}
    </div>
  );
}
