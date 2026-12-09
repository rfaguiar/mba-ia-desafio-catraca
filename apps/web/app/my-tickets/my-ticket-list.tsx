import type { ParticipantTicket } from '../../lib/ticket-api';
import { presentTicketStatus } from '../../lib/ticket-presenter';
import { CopyTicketCode } from '../../components/copy-ticket-code';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

type MyTicketListProps = {
  tickets: ParticipantTicket[];
};

export function MyTicketList({ tickets }: MyTicketListProps) {
  if (tickets.length === 0) {
    return (
      <section className="empty-tickets" role="status">
        <h2>Nenhum ingresso</h2>
        <p>Os ingressos comprados nesta conta aparecerão aqui.</p>
      </section>
    );
  }

  return (
    <ul className="ticket-list" aria-label="Ingressos do participante">
      {tickets.map((ticket) => (
        <li
          key={ticket.ticketId}
          className="ticket-card"
          data-ticket-id={ticket.ticketId}
        >
          <span className="eyebrow">Ingresso</span>
          <h2>{ticket.event.name}</h2>
          <dl>
            <div>
              <dt>Início</dt>
              <dd>
                <time dateTime={ticket.event.startsAt}>
                  {formatDate(ticket.event.startsAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt>Local</dt>
              <dd>{ticket.event.location}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{presentTicketStatus(ticket.status)}</dd>
            </div>
            <div>
              <dt>Valor pago</dt>
              <dd>{formatPrice(ticket.priceCents)}</dd>
            </div>
            <div>
              <dt>Comprado em</dt>
              <dd>
                <time dateTime={ticket.createdAt}>
                  {formatDate(ticket.createdAt)}
                </time>
              </dd>
            </div>
            <div className="ticket-code">
              <dt>Código</dt>
              <dd>
                <CopyTicketCode code={ticket.code} />
              </dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

function formatDate(value: string): string {
  return `${dateFormatter.format(new Date(value))} UTC`;
}

function formatPrice(priceCents: number): string {
  return priceFormatter.format(priceCents / 100);
}
