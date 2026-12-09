'use client';

import { useState } from 'react';

type CopyTicketCodeProps = {
  code: string;
};

export function CopyTicketCode({ code }: CopyTicketCodeProps) {
  const [feedback, setFeedback] = useState('');

  async function copyCode(): Promise<void> {
    try {
      if (!navigator.clipboard) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(code);
      setFeedback('Código copiado');
    } catch {
      setFeedback('Não foi possível copiar. Selecione o código manualmente.');
    }
  }

  return (
    <div className="copy-ticket-code">
      <code tabIndex={0}>{code}</code>
      <button
        type="button"
        className="secondary-button"
        onClick={() => void copyCode()}
      >
        Copiar código
      </button>
      <p
        className="copy-ticket-feedback"
        role="status"
        aria-label="Resultado da cópia"
        aria-live="polite"
      >
        {feedback}
      </p>
    </div>
  );
}
