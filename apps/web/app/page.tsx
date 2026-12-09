import Link from 'next/link';
import { EventCard } from '../components/event-card';
import { getSession } from '../lib/session';
import { LogoutButton } from '../components/logout-button';
import { listPublicEvents } from '../lib/event-api.server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [session, events] = await Promise.all([
    getSession(),
    listPublicEvents(),
  ]);

  return (
    <main className="catalog-page">
      <header className="catalog-header">
        <div>
          <span className="eyebrow">Catraca</span>
          <h1>Eventos disponíveis</h1>
          <p>Escolha o próximo encontro público e acompanhe a disponibilidade.</p>
        </div>
        <div className="home-actions">
          {session ? (
            <>
              <span className="status" role="status">Autenticado</span>
              {session.role === 'organizer' && (
                <Link href="/organizer">Gerir eventos</Link>
              )}
              {session.role === 'participant' && (
                <Link href="/my-tickets">Meus ingressos</Link>
              )}
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/register">Criar conta</Link>
              <Link href="/login">Entrar</Link>
            </>
          )}
        </div>
      </header>
      <section
        className="event-grid"
        aria-label="Catálogo público"
      >
        {events.length === 0 ? (
          <p role="status">Não há eventos publicados no momento.</p>
        ) : (
          events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              canPurchase={session?.role === 'participant'}
            />
          ))
        )}
      </section>
    </main>
  );
}
