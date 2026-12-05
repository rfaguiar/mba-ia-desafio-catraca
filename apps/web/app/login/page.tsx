import type { Metadata } from 'next';
import { safeLocalDestination } from '../../lib/navigation';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Entrar | Catraca',
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <main className="auth-page">
      <LoginForm destination={safeLocalDestination(params.next)} />
    </main>
  );
}
