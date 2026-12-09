export default function MyTicketsLoading() {
  return (
    <main className="tickets-page">
      <section className="ticket-loading" role="status" aria-live="polite">
        <span className="eyebrow">Meus ingressos</span>
        <p>Carregando ingressos...</p>
      </section>
    </main>
  );
}
