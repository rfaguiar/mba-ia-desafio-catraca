import Link from 'next/link';
import { getOrganizerEvent } from '../../../../lib/event-api.server';
import { getOperationalPanel } from '../../../../lib/operational-panel-api.server';
import {
  OrganizerAccessDenied,
  OrganizerLayout,
  requireOrganizer,
} from '../../organizer-layout';
import { EditEventForm } from './edit-event-form';
import { EventManagementActions } from './event-management-actions';
import { CancelledEventSummary } from './cancelled-event-summary';
import { CancelledCheckInProbeIfAvailable } from './cancelled-check-in-probe-if-available';
import { PublishEventButton } from './publish-event-button';
import { CheckInPanel } from './check-in-panel';
import { OperationalCounters } from './operational-counters';

type OrganizerEventPageProps = {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ edit?: string }>;
};

export default async function OrganizerEventPage({
  params,
  searchParams,
}: OrganizerEventPageProps) {
  const { eventId } = await params;
  const nextPath = `/organizer/events/${encodeURIComponent(eventId)}`;
  const session = await requireOrganizer(nextPath);
  if (!session) {
    return (
      <main>
        <OrganizerAccessDenied />
      </main>
    );
  }
  const resource = await getOrganizerEvent(eventId);

  if (!resource) {
    return (
      <main>
        <OrganizerLayout name={session.name}>
          <h2>Recurso indisponível</h2>
          <p>Não encontramos esse recurso para sua conta.</p>
          <Link href="/organizer">Voltar à lista</Link>
        </OrganizerLayout>
      </main>
    );
  }
  const dashboard = await getOperationalPanel(eventId);

  const editing =
    resource.status !== 'cancelled' &&
    (await searchParams).edit === '1';

  return (
    <main>
      <OrganizerLayout name={session.name}>
        <article>
          <h2>{resource.name}</h2>
          {resource.status === 'cancelled' ? (
            <>
              <CancelledEventSummary event={resource} />
              {dashboard ? (
                <OperationalCounters dashboard={dashboard} />
              ) : null}
              <CancelledCheckInProbeIfAvailable eventId={resource.id} />
            </>
          ) : (
            <>
              {dashboard ? (
                <CheckInPanel
                  eventId={resource.id}
                  initialDashboard={dashboard}
                />
              ) : null}
              <p className="status">{eventStatusLabel(resource.status)}</p>
            </>
          )}
          {editing ? (
            <EditEventForm event={resource} />
          ) : (
            <>
              <dl className="event-management-summary">
                <div>
                  <dt>Início</dt>
                  <dd>{formatEventDate(resource.startsAt)}</dd>
                </div>
                <div>
                  <dt>Local</dt>
                  <dd>{resource.location}</dd>
                </div>
                <div>
                  <dt>Lotação</dt>
                  <dd>{resource.capacity}</dd>
                </div>
                <div>
                  <dt>Vagas ocupadas</dt>
                  <dd>{resource.occupiedSeats}</dd>
                </div>
              </dl>
              {resource.status !== 'cancelled' ? (
                <Link href={`${resource.managementUrl}?edit=1`}>Editar</Link>
              ) : null}
              {resource.status === 'draft' ? (
                <PublishEventButton eventId={resource.id} />
              ) : null}
              <EventManagementActions event={{
                id: resource.id,
                managementUrl: resource.managementUrl,
                status: resource.status,
              }} />
            </>
          )}
          <Link href="/organizer">Voltar à lista</Link>
        </article>
      </OrganizerLayout>
    </main>
  );
}

function formatEventDate(value: string): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(value));
  return `${formatted} UTC`;
}

function eventStatusLabel(
  status: 'draft' | 'published' | 'cancelled',
): string {
  if (status === 'published') return 'Publicado';
  if (status === 'cancelled') return 'Evento cancelado';
  return 'Rascunho';
}
