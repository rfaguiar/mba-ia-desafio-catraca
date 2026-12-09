'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  listParticipantTickets,
  purchaseTicket,
  TicketApiError,
  type ParticipantTicket,
  type TicketPurchase,
} from '../lib/ticket-api';
import { authenticationPath } from '../lib/navigation';
import { presentTicketStatus } from '../lib/ticket-presenter';

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
let participantTicketsSnapshot:
  | ReturnType<typeof listParticipantTickets>
  | null = null;

type PurchaseTicketFormProps = {
  eventId: string;
  initiallySoldOut: boolean;
};

export function PurchaseTicketForm({
  eventId,
  initiallySoldOut,
}: PurchaseTicketFormProps) {
  const [cardNumber, setCardNumber] = useState('');
  const [ticket, setTicket] = useState<TicketPurchase | null>(null);
  const [soldOut, setSoldOut] = useState(initiallySoldOut);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [purchaseStateUnknown, setPurchaseStateUnknown] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [restoredTicket, setRestoredTicket] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    setRestoring(true);
    setRestoredTicket(false);
    let active = true;
    void participantTicketSnapshot()
      .then(({ tickets }) => {
        if (!active) return;
        const restored = tickets.find((item) => item.event.id === eventId);
        if (restored) {
          setTicket(toTicketPurchase(restored));
          setRestoredTicket(true);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (redirectIfUnauthenticated(error, eventId)) return;
        setMessage('Não foi possível consultar ingressos anteriores.');
      })
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
      participantTicketsSnapshot = null;
    };
  }, [eventId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || (ticket && !restoredTicket)) return;
    if (restoredTicket) {
      setTicket(null);
      setRestoredTicket(false);
    }
    if (!/^\d{16}$/u.test(cardNumber)) {
      setCardNumber('');
      setMessage('Cartão inválido');
      return;
    }

    submitting.current = true;
    setPending(true);
    setMessage('');
    try {
      const created = await purchaseTicket(eventId, cardNumber);
      setTicket(created);
      setRestoredTicket(false);
      setSoldOut(false);
      setPurchaseStateUnknown(false);
    } catch (error) {
      if (error instanceof TicketApiError) {
        if (error.code === 'sold_out') {
          setSoldOut(true);
          setMessage('');
        } else if (redirectIfUnauthenticated(error, eventId)) {
          return;
        } else if (
          error.status === 404 &&
          error.code === 'event_not_available'
        ) {
          window.location.reload();
        } else if (
          error.code === 'invalid_card' ||
          error.code === 'invalid_request'
        ) {
          setMessage('Cartão inválido');
        } else {
          setPurchaseStateUnknown(true);
          setMessage('Não foi possível confirmar o estado da compra');
        }
      } else {
        setPurchaseStateUnknown(true);
        setMessage('Não foi possível confirmar o estado da compra');
      }
    } finally {
      submitting.current = false;
      setPending(false);
      setCardNumber('');
    }
  }

  async function reconcilePurchase(): Promise<void> {
    setReconciling(true);
    setMessage('');
    try {
      const { tickets } = await listParticipantTickets();
      const ownsEventTicket = tickets.some(
        (item) => item.event.id === eventId,
      );
      if (!ownsEventTicket) {
        setMessage('Ainda não foi possível confirmar o estado da compra');
        return;
      }
      setMessage(
        'Há ingressos registrados em Meus ingressos. Confirme os detalhes antes de tentar novamente.',
      );
    } catch (error: unknown) {
      if (redirectIfUnauthenticated(error, eventId)) return;
      setMessage('Não foi possível consultar Meus ingressos.');
    } finally {
      setReconciling(false);
    }
  }

  if (restoring) {
    return <p role="status">Carregando ingresso...</p>;
  }

  const ticketConfirmation = ticket ? (
    <>
        <section className="purchase-confirmation" role="status">
          <p>
            Status: <strong>{presentTicketStatus(ticket.status)}</strong>
          </p>
          <dl>
            <div>
              <dt>Código</dt>
              <dd>{ticket.code}</dd>
            </div>
            <div>
              <dt>Valor pago</dt>
              <dd>{priceFormatter.format(ticket.priceCents / 100)}</dd>
            </div>
          </dl>
          {message && <p className="field-error">{message}</p>}
          {ticket.status === 'declined' && !soldOut && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setTicket(null);
                setMessage('');
                setSoldOut(false);
              }}
            >
              Tentar outro cartão
            </button>
          )}
        </section>
        {soldOut && (
          <p className="purchase-sold-out" role="status">
            Ingressos esgotados
          </p>
        )}
      </>
  ) : null;

  if (ticket && (!restoredTicket || soldOut)) {
    return ticketConfirmation;
  }

  if (purchaseStateUnknown) {
    return (
      <section className="purchase-recovery-error" role="alert">
        <p>{message || 'Não foi possível confirmar o estado da compra'}</p>
        <p>Consulte ou recarregue Meus ingressos.</p>
        <div className="purchase-recovery-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={reconciling}
            onClick={() => void reconcilePurchase()}
          >
            {reconciling ? 'Consultando...' : 'Consultar Meus ingressos'}
          </button>
          <Link className="secondary-link" href="/my-tickets">
            Abrir Meus ingressos
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      {ticketConfirmation}
      <p
        className="purchase-sold-out"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {soldOut ? 'Ingressos esgotados' : ''}
      </p>
      {!soldOut && (
        <form className="purchase-form" onSubmit={submit} noValidate>
          <label htmlFor={`card-${eventId}`}>Cartão</label>
          <input
            id={`card-${eventId}`}
            name="cardNumber"
            type="text"
            inputMode="numeric"
            autoComplete="cc-number"
            value={cardNumber}
            onChange={(input) => setCardNumber(input.currentTarget.value)}
            aria-invalid={message === 'Cartão inválido'}
            aria-describedby={message ? `purchase-error-${eventId}` : undefined}
            disabled={pending}
          />
          {message && (
            <p
              id={`purchase-error-${eventId}`}
              className="form-error"
              role="alert"
            >
              {message}
            </p>
          )}
          <button type="submit" disabled={pending}>
            {pending ? 'Comprando...' : 'Comprar ingresso'}
          </button>
        </form>
      )}
    </>
  );
}

function redirectIfUnauthenticated(error: unknown, eventId: string): boolean {
  if (
    !(error instanceof TicketApiError) ||
    error.status !== 401 ||
    error.code !== 'unauthenticated'
  ) {
    return false;
  }

  window.location.assign(
    authenticationPath('/login', `/#event-${eventId}`),
  );
  return true;
}

function participantTicketSnapshot(): ReturnType<
  typeof listParticipantTickets
> {
  participantTicketsSnapshot ??= listParticipantTickets().catch((error) => {
    participantTicketsSnapshot = null;
    throw error;
  });
  return participantTicketsSnapshot;
}

function toTicketPurchase(ticket: ParticipantTicket): TicketPurchase {
  return {
    ticketId: ticket.ticketId,
    code: ticket.code,
    eventId: ticket.event.id,
    status: ticket.status,
    checkedIn: false,
    priceCents: ticket.priceCents,
    createdAt: ticket.createdAt,
  };
}
