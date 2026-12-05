'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function LogoutButton() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function handleLogout(): Promise<void> {
    setPending(true);
    setMessage('');

    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) {
        setMessage('Não foi possível sair. Tente novamente.');
        return;
      }

      router.replace('/login');
      router.refresh();
    } catch {
      setMessage('Não foi possível sair. Tente novamente.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="logout-area">
      <button
        className="secondary-button"
        type="button"
        disabled={pending}
        onClick={handleLogout}
      >
        {pending ? 'Saindo…' : 'Sair'}
      </button>
      {message ? (
        <p className="form-error" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  );
}
