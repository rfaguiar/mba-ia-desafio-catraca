import type { Metadata } from 'next';
import { safeLocalDestination } from '../../lib/navigation';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Criar conta | Catraca',
};

type RegisterPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const params = await searchParams;
  return (
    <main className="auth-page">
      <RegisterForm destination={safeLocalDestination(params.next)} />
    </main>
  );
}
