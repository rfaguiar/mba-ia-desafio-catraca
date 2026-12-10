import { type OrganizerEvent } from '../../../../lib/event-api';

type CancelledEventSummaryProps = {
  event: Pick<OrganizerEvent, 'refundedCount'>;
};

export function CancelledEventSummary({
  event,
}: CancelledEventSummaryProps) {
  return (
    <section
      className="cancelled-event-summary"
      aria-label="Resumo do evento cancelado"
    >
      <h3>Evento cancelado</h3>
      <dl className="event-management-summary">
        <div>
          <dt>Vagas disponíveis</dt>
          <dd>0</dd>
        </div>
        <div>
          <dt>Receita</dt>
          <dd>R$ 0,00</dd>
        </div>
        <div>
          <dt>Ingressos estornados</dt>
          <dd>{event.refundedCount ?? 0}</dd>
        </div>
      </dl>
    </section>
  );
}
