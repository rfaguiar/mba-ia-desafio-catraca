import Link from 'next/link';
import { listOrganizerEvents } from '../../lib/event-api.server';
import {
  OrganizerAccessDenied,
  OrganizerLayout,
  requireOrganizer,
} from './organizer-layout';

export default async function OrganizerPage() {
  const session = await requireOrganizer('/organizer');
  if (!session) {
    return (
      <main>
        <OrganizerAccessDenied />
      </main>
    );
  }
  const events = await listOrganizerEvents();

  return (
    <main>
      <OrganizerLayout name={session.name}>
        <div className="organizer-list-heading">
          <h2>Meus eventos</h2>
          <Link href="/organizer/events/new">Criar evento</Link>
        </div>
        {events.length === 0 ? (
          <p role="status">Você ainda não criou eventos.</p>
        ) : (
          <ul className="resource-list">
            {events.map((event) => (
              <li key={event.id}>
                <Link href={event.managementUrl}>
                  <span>{event.name}</span>
                  <small>{eventStatusLabel(event.status)}</small>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </OrganizerLayout>
    </main>
  );
}

function eventStatusLabel(
  status: 'draft' | 'published' | 'cancelled',
): string {
  if (status === 'published') return 'Publicado';
  if (status === 'cancelled') return 'Cancelado';
  return 'Rascunho';
}
