'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

type LoginFormProps = {
  destination: string;
};

export function LoginForm({ destination }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setPending(true);
    setMessage('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (response.ok) {
        window.location.assign(destination);
        return;
      }

      setMessage(
        response.status === 401
          ? 'E-mail ou senha inválidos'
          : 'Não foi possível entrar. Tente novamente.',
      );
    } catch {
      setMessage('Não foi possível entrar. Tente novamente.');
    } finally {
      setPassword('');
      setPending(false);
    }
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
        Ainda não tem conta? <Link href="/register">Criar conta</Link>
      </p>
    </section>
  );
}
