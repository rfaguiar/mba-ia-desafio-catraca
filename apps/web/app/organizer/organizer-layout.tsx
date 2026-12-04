import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { LogoutButton } from '../../components/logout-button';
import {
  getSession,
  type SessionPrincipal,
} from '../../lib/session';

type OrganizerLayoutProps = {
  children: ReactNode;
  name: string;
};

type OrganizerGuard = SessionPrincipal | null;

export async function requireOrganizer(
  nextPath: string,
): Promise<OrganizerGuard> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return session.role === 'organizer' ? session : null;
}

export function OrganizerLayout({ children, name }: OrganizerLayoutProps) {
  return (
    <section className="readiness-card organizer-card" aria-labelledby="organizer-title">
      <div className="organizer-heading">
        <div>
          <span className="eyebrow">Área do organizador</span>
          <h1 id="organizer-title">Recursos de {name}</h1>
        </div>
        <LogoutButton />
      </div>
      {children}
    </section>
  );
}

export function OrganizerAccessDenied() {
  return (
    <section className="readiness-card" aria-labelledby="access-title">
      <span className="eyebrow">Acesso protegido</span>
      <h1 id="access-title">Acesso negado</h1>
      <p>Esta área está disponível somente para organizadores.</p>
      <LogoutButton />
    </section>
  );
}
