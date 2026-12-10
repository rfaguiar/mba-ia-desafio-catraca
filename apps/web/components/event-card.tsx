import type { PublicEvent } from '../lib/event-api';
import Link from 'next/link';
import { authenticationPath } from '../lib/navigation';
import { PurchaseTicketForm } from './purchase-ticket-form';

const startFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'UTC',
});

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

type EventCardProps = {
  event: PublicEvent;
  canPurchase: boolean;
};

export function EventCard({ event, canPurchase }: EventCardProps) {
  const startsAt = new Date(event.startsAt);
  const terminal = event.status === 'cancelled';

  return (
    <article className="event-card" id={`event-${event.id}`}>
      <span className="eyebrow">Próximo evento</span>
      <h2>{event.name}</h2>
      <dl>
        <div>
          <dt>Início</dt>
          <dd>
            <time dateTime={event.startsAt}>{formatStart(startsAt)}</time>
          </dd>
        </div>
        <div>
          <dt>Local</dt>
          <dd>{event.location}</dd>
        </div>
        <div>
          <dt>Preço</dt>
          <dd>{formatPrice(event.priceCents)}</dd>
        </div>
        <div>
          <dt>Disponibilidade</dt>
          <dd>{availableSeatsLabel(event.availableSeats)}</dd>
        </div>
      </dl>
      {terminal ? (
        <p className="purchase-sold-out" role="status">
          Evento cancelado
        </p>
      ) : canPurchase ? (
        <PurchaseTicketForm
          eventId={event.id}
          initiallySoldOut={event.availableSeats <= 0}
        />
      ) : event.availableSeats > 0 ? (
        <Link
          className="purchase-link"
          href={authenticationPath('/login', `/#event-${event.id}`)}
        >
          Comprar ingresso
        </Link>
      ) : (
        <p className="purchase-sold-out" role="status">
          Ingressos esgotados
        </p>
      )}
    </article>
  );
}

function formatStart(startsAt: Date): string {
  return `${startFormatter.format(startsAt)} UTC`;
}

function formatPrice(priceCents: number): string {
  return priceFormatter.format(priceCents / 100);
}

function availableSeatsLabel(availableSeats: number): string {
  if (availableSeats === 1) return '1 vaga disponível';
  return `${availableSeats} vagas disponíveis`;
}
