import { redirect } from 'next/navigation';
import { getSession } from '../../lib/session';
import { LogoutButton } from '../../components/logout-button';

export default async function OrganizerPage() {
  const session = await getSession();
  if (!session) redirect('/login?next=%2Forganizer');

  if (session.role !== 'organizer') {
    return (
      <main>
        <section className="readiness-card" aria-labelledby="access-title">
          <span className="eyebrow">Acesso protegido</span>
          <h1 id="access-title">Acesso negado</h1>
          <p>Esta área está disponível somente para organizadores.</p>
          <LogoutButton />
        </section>
      </main>
    );
  }

  return (
    <main>
      <section className="readiness-card" aria-labelledby="organizer-title">
        <span className="eyebrow">Área do organizador</span>
        <h1 id="organizer-title">Preparação dos seus recursos</h1>
        <p>A listagem protegida será disponibilizada nesta área.</p>
        <LogoutButton />
      </section>
    </main>
  );
}
