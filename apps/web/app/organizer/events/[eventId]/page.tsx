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
          <p className="status">
            {resource.status === 'published' ? 'Publicado' : 'Rascunho'}
          </p>
          <dl className="event-details">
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
            <div>
              <dt>Preço</dt>
              <dd>{formatEventPrice(resource.priceCents)}</dd>
            </div>
          </dl>
          {resource.status === 'draft' ? (
            <PublishEventButton eventId={resource.id} />
          ) : null}
          <Link href="/organizer">Voltar à lista</Link>
        </article>
      </OrganizerLayout>
    </main>
  );
}

function formatEventDate(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(value));
}

function formatEventPrice(cents: number): string {
  const whole = Math.trunc(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');
  return `R$ ${whole},${fraction}`;
}
