import Link from 'next/link';
import { getSession } from '../lib/session';
import { LogoutButton } from '../components/logout-button';

export default async function HomePage() {
  const session = await getSession();

  return (
    <main>
      <section className="readiness-card" aria-labelledby="readiness-title">
        <span className="eyebrow">Fundação operacional</span>
        {session ? (
          <>
            <h1 id="readiness-title">Sessão confirmada</h1>
            <dl className="session-summary">
              <div>
                <dt>Nome</dt>
                <dd>{session.name}</dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd>{session.email}</dd>
              </div>
              <div>
                <dt>Papel</dt>
                <dd>{session.role}</dd>
              </div>
            </dl>
            <span className="status" role="status">
              Autenticado
            </span>
            <LogoutButton />
          </>
        ) : (
          <>
            <h1 id="readiness-title">
              Catraca está pronta para receber as features.
            </h1>
            <p>
              A origem web está ativa. O catálogo e a compra serão adicionados
              pelas próximas features.
            </p>
            <div className="home-actions">
              <Link href="/register">Criar conta</Link>
              <Link href="/login">Entrar</Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
