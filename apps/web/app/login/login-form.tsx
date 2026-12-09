'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { authenticationPath } from '../../lib/navigation';
import { useAuthSubmission } from '../../lib/use-auth-submission';

type LoginFormProps = {
  destination: string;
};

export function LoginForm({ destination }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { message, pending, submit } = useAuthSubmission(destination);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await submit({
      endpoint: '/api/auth/login',
      payload: { email, password },
      failureMessage: (response) =>
        response.status === 401 || response.status === 422
          ? 'E-mail ou senha inválidos'
          : 'Não foi possível entrar. Tente novamente.',
      unavailableMessage: 'Não foi possível entrar. Tente novamente.',
    });
    setPassword('');
  }

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <span className="eyebrow">Acesso seguro</span>
      <h1 id="login-title">Entre na sua conta</h1>
      <p>Continue com o e-mail e a senha cadastrados.</p>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="login-email">E-mail</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor="login-password">Senha</label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {message ? (
          <p className="form-error" role="alert">
            {message}
          </p>
        ) : null}
        <button type="submit" disabled={pending}>
          {pending ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="auth-switch">
        Ainda não tem conta?{' '}
        <Link href={authenticationPath('/register', destination)}>
          Criar conta
        </Link>
      </p>
    </section>
  );
}
