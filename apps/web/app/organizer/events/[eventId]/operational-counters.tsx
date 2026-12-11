import type { OperationalPanel } from '../../../../lib/operational-panel-api';

type OperationalCountersProps = {
  dashboard: OperationalPanel;
};

export function OperationalCounters({
  dashboard,
}: OperationalCountersProps) {
  return (
    <section aria-labelledby="operational-panel-title">
      <h3 id="operational-panel-title">Painel operacional</h3>
      <dl className="event-management-summary operational-counters">
        <div>
          <dt>Confirmados</dt>
          <dd>{dashboard.confirmed}</dd>
        </div>
        <div>
          <dt>Pendentes</dt>
          <dd>{dashboard.pending}</dd>
        </div>
        <div>
          <dt>Check-ins</dt>
          <dd>{dashboard.checkIns}</dd>
        </div>
        <div>
          <dt>Vagas disponíveis</dt>
          <dd>{dashboard.availableSeats}</dd>
        </div>
        <div>
          <dt>Receita (centavos)</dt>
          <dd>{dashboard.revenueCents}</dd>
        </div>
        <div>
          <dt>Estornados</dt>
          <dd>{dashboard.refunded}</dd>
        </div>
      </dl>
    </section>
  );
}
