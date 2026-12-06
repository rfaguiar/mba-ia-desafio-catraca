import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getOrganizerEvent } from '../../../../lib/event-api.server';
import {
  OrganizerLayout,
  requireOrganizer,
} from '../../organizer-layout';
import { PublishEventButton } from './publish-event-button';

type OrganizerEventPageProps = {
  params: Promise<{ eventId: string }>;
};

export default async function OrganizerEventPage({
  params,
}: OrganizerEventPageProps) {
  const { eventId } = await params;
  const nextPath = `/organizer/events/${encodeURIComponent(eventId)}`;
  const session = await requireOrganizer(nextPath);
  if (!session) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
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

  return (
    <main>
      <OrganizerLayout name={session.name}>
        <article>
          <h2>{resource.name}</h2>
          <p className="status">{eventStatusLabel(resource.status)}</p>
          {resource.status === 'draft' ? (
            <PublishEventButton eventId={resource.id} />
          ) : null}
          <Link href="/organizer">Voltar à lista</Link>
        </article>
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
