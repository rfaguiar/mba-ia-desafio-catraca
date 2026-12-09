'use client';

type MyTicketsErrorProps = {
  reset: () => void;
};

export default function MyTicketsError({ reset }: MyTicketsErrorProps) {
  return (
    <main className="tickets-page">
      <section className="readiness-card" role="alert">
        <span className="eyebrow">Meus ingressos</span>
        <h1>Não foi possível carregar os ingressos</h1>
        <p>
          O estado atual não foi confirmado. Recarregue para consultar novamente
          a origem de verdade.
        </p>
        <button className="secondary-button" type="button" onClick={reset}>
          Tentar novamente
        </button>
      </section>
    </main>
  );
}
