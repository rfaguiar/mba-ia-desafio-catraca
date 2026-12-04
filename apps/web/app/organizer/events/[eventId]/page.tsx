import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuthorizationResource } from '../../../../lib/authorization';
import {
  OrganizerLayout,
  requireOrganizer,
} from '../../organizer-layout';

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
  const resource = await getAuthorizationResource(eventId);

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
          <p>Recurso F02 protegido por propriedade.</p>
          <Link href="/organizer">Voltar à lista</Link>
        </article>
      </OrganizerLayout>
    </main>
  );
}
