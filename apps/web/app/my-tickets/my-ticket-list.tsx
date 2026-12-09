import type { ParticipantTicket } from '../../lib/ticket-api';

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
        <li key={ticket.ticketId}>
          <span className="eyebrow">Ingresso</span>
          <h2>{ticket.event.name}</h2>
          <p>{ticket.code}</p>
        </li>
      ))}
    </ul>
  );
}
