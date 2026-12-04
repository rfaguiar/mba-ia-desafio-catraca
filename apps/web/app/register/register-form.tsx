'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

type RegisterFormProps = {
  destination: string;
};

type RegisterError = {
  error?: string;
  fields?: Record<string, string>;
};

export function RegisterForm({ destination }: RegisterFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setPending(true);
    setMessage('');
    setFields({});

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      if (response.ok) {
        window.location.assign(destination);
        return;
      }

      const error = (await response.json()) as RegisterError;
      setFields(error.fields ?? {});
      setMessage(registerErrorMessage(error.error));
    } catch {
      setMessage('Não foi possível criar sua conta. Tente novamente.');
    } finally {
      setPassword('');
      setPending(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="register-title">
      <span className="eyebrow">Conta participante</span>
      <h1 id="register-title">Crie sua conta</h1>
      <p>Use e-mail e senha para acessar seus ingressos.</p>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="register-name">Nome</label>
        <input
          id="register-name"
          name="name"
          autoComplete="name"
          minLength={2}
          maxLength={120}
          required
          value={name}
          aria-invalid={Boolean(fields.name)}
          aria-describedby={fields.name ? 'register-name-error' : undefined}
          onChange={(event) => setName(event.target.value)}
        />
        {fields.name ? (
          <span className="field-error" id="register-name-error">
            {fields.name}
          </span>
        ) : null}

        <label htmlFor="register-email">E-mail</label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={320}
          required
          value={email}
          aria-invalid={Boolean(fields.email)}
          aria-describedby={fields.email ? 'register-email-error' : undefined}
          onChange={(event) => setEmail(event.target.value)}
        />
        {fields.email ? (
          <span className="field-error" id="register-email-error">
            {fields.email}
          </span>
        ) : null}

        <label htmlFor="register-password">Senha</label>
        <input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          value={password}
          aria-invalid={Boolean(fields.password)}
          aria-describedby={
            fields.password ? 'register-password-error' : undefined
          }
          onChange={(event) => setPassword(event.target.value)}
        />
        {fields.password ? (
          <span className="field-error" id="register-password-error">
            {fields.password}
          </span>
        ) : null}

        {message ? (
          <p className="form-error" role="alert">
            {message}
          </p>
        ) : null}
        <button type="submit" disabled={pending}>
          {pending ? 'Criando conta…' : 'Criar conta'}
        </button>
      </form>
      <p className="auth-switch">
        Já tem conta? <Link href="/login">Entrar</Link>
      </p>
    </section>
  );
}

function registerErrorMessage(error: string | undefined): string {
  if (error === 'invalid_request') {
    return 'Confira os campos destacados e tente novamente.';
  }
  if (error === 'email_taken') return 'Este e-mail já está cadastrado.';
  return 'Não foi possível criar sua conta. Tente novamente.';
}
