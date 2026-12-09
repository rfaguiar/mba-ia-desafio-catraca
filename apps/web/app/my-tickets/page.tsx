import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LogoutButton } from '../../components/logout-button';
import { getSession } from '../../lib/session';
import { listParticipantTicketsOnServer } from '../../lib/ticket-api.server';
import { TicketApiError } from '../../lib/ticket-api';
import { MyTicketList } from './my-ticket-list';

export const dynamic = 'force-dynamic';

export default async function MyTicketsPage() {
  const session = await getSession();
  if (!session) redirect('/login?next=%2Fmy-tickets');
  if (session.role !== 'participant') {
    return (
      <main>
        <section className="readiness-card" aria-labelledby="access-title">
          <span className="eyebrow">Acesso protegido</span>
          <h1 id="access-title">Acesso negado</h1>
          <p>Esta área está disponível somente para participantes.</p>
          <LogoutButton />
        </section>
      </main>
    );
  }

  let tickets;
  try {
    ({ tickets } = await listParticipantTicketsOnServer());
  } catch (error) {
    if (
      error instanceof TicketApiError &&
      error.status === 401 &&
      error.code === 'unauthenticated'
    ) {
      redirect('/login?next=%2Fmy-tickets');
    }
    throw error;
  }

  return (
    <main className="tickets-page">
      <header className="tickets-heading">
        <div>
          <span className="eyebrow">Área do participante</span>
          <h1>Meus ingressos</h1>
          <p>Ingressos vinculados à conta de {session.name}.</p>
        </div>
        <div className="home-actions">
          <Link href="/">Explorar eventos</Link>
          <LogoutButton />
        </div>
      </header>
      <MyTicketList tickets={tickets} />
    </main>
  );
}
