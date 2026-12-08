'use client';

import { useEffect, useRef, useState } from 'react';
import {
  getTicketPurchase,
  purchaseTicket,
  TicketApiError,
  type TicketPurchase,
} from '../lib/ticket-api';

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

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
  const submitting = useRef(false);

  useEffect(() => {
    const ticketId = window.localStorage.getItem(storageKey(eventId));
    if (!ticketId) return;

    let active = true;
    void getTicketPurchase(ticketId)
      .then((restored) => {
        if (!active) return;
        setTicket(restored);
        setSoldOut(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof TicketApiError && error.status === 404) {
          window.localStorage.removeItem(storageKey(eventId));
          return;
        }
        setMessage('Não foi possível recuperar o ingresso.');
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || ticket) return;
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
      window.localStorage.setItem(storageKey(eventId), created.ticketId);
      setTicket(created);
      setSoldOut(false);
    } catch (error) {
      if (error instanceof TicketApiError) {
        if (error.code === 'sold_out') {
          setSoldOut(true);
          setMessage('');
        } else if (
          error.code === 'invalid_card' ||
          error.code === 'invalid_request'
        ) {
          setMessage('Cartão inválido');
        } else {
          setMessage('Não foi possível concluir a compra.');
        }
      } else {
        setMessage('Não foi possível concluir a compra.');
      }
    } finally {
      submitting.current = false;
      setPending(false);
      setCardNumber('');
    }
  }

  if (ticket) {
    return (
      <section className="purchase-confirmation" role="status">
        <p>
          Status: <strong>{statusLabel(ticket.status)}</strong>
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
      </section>
    );
  }

  if (soldOut) {
    return <p className="purchase-sold-out">Ingressos esgotados</p>;
  }

  return (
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
  );
}

function storageKey(eventId: string): string {
  return `catraca:purchase:${eventId}`;
}

function statusLabel(status: TicketPurchase['status']): string {
  const labels: Record<TicketPurchase['status'], string> = {
    pending: 'pendente',
    confirmed: 'confirmado',
    declined: 'recusado',
    cancelled: 'cancelado',
    refunded: 'estornado',
  };
  return labels[status];
}
