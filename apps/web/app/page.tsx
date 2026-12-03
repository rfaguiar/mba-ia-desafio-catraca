export default function HomePage() {
  return (
    <main>
      <section className="readiness-card" aria-labelledby="readiness-title">
        <span className="eyebrow">Fundação operacional</span>
        <h1 id="readiness-title">Catraca está pronta para receber as features.</h1>
        <p>
          A origem web está ativa. O catálogo, a compra e as áreas autenticadas
          serão adicionados pelas features do produto.
        </p>
        <span className="status" role="status">
          Web pronta
        </span>
      </section>
    </main>
  );
}
