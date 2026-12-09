'use client';

import { useEffect, useRef, useState } from 'react';
import {
  getTicketPurchase,
  listParticipantTickets,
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
  participantId: string;
  initiallySoldOut: boolean;
};

export function PurchaseTicketForm({
  eventId,
  participantId,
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
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const submitting = useRef(false);
  const knownTicketIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    setRestoring(true);
    setRestoreFailed(false);
    let ticketId: string | null;
    try {
      ticketId = window.localStorage.getItem(
        storageKey(participantId, eventId),
      );
    } catch {
      setMessage('A recuperação do ingresso não está disponível.');
      setRestoring(false);
      return;
    }
    if (!ticketId) {
      setRestoring(false);
      return;
    }

    let active = true;
    void getTicketPurchase(ticketId)
      .then((restored) => {
        if (!active) return;
        if (restored.eventId !== eventId) {
          try {
            window.localStorage.removeItem(
              storageKey(participantId, eventId),
            );
          } catch {
            setMessage('Não foi possível limpar o ingresso antigo.');
          }
          return;
        }
        setTicket(restored);
        setSoldOut(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof TicketApiError && error.status === 404) {
          try {
            window.localStorage.removeItem(
              storageKey(participantId, eventId),
            );
          } catch {
            setMessage('Não foi possível limpar o ingresso antigo.');
          }
          return;
        }
        setRestoreFailed(true);
        setMessage('Não foi possível recuperar o ingresso.');
      })
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
    };
  }, [eventId, participantId, restoreAttempt]);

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
    let purchaseAttempted = false;
    try {
      const owned = await listParticipantTickets();
      knownTicketIds.current = new Set(
        owned.tickets.map((item) => item.ticketId),
      );
      purchaseAttempted = true;
      const created = await purchaseTicket(eventId, cardNumber);
      setTicket(created);
      setSoldOut(false);
      setPurchaseStateUnknown(false);
      try {
        window.localStorage.setItem(
          storageKey(participantId, eventId),
          created.ticketId,
        );
      } catch {
        setMessage(
          'Ingresso comprado, mas a recuperação após recarregar ficou indisponível.',
        );
      }
    } catch (error) {
      if (!purchaseAttempted) {
        setMessage('Não foi possível verificar seus ingressos antes da compra.');
        return;
      }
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
      const candidates = tickets.filter(
        (item) =>
          item.event.id === eventId &&
          !knownTicketIds.current.has(item.ticketId),
      );
      if (candidates.length === 0) {
        setMessage('Ainda não foi possível confirmar o estado da compra');
        return;
      }
      if (candidates.length > 1) {
        setMessage(
          'Mais de um ingresso novo foi encontrado. Consulte Meus ingressos para identificar a compra.',
        );
        return;
      }
      const [recovered] = candidates;
      if (!recovered) return;

      setTicket({
        ticketId: recovered.ticketId,
        code: recovered.code,
        eventId: recovered.event.id,
        status: recovered.status,
        checkedIn: false,
        priceCents: recovered.priceCents,
        createdAt: recovered.createdAt,
      });
      setPurchaseStateUnknown(false);
      try {
        window.localStorage.setItem(
          storageKey(participantId, eventId),
          recovered.ticketId,
        );
      } catch {
        setMessage(
          'Ingresso recuperado, mas a recuperação após recarregar ficou indisponível.',
        );
      }
    } catch {
      setMessage('Não foi possível consultar Meus ingressos.');
    } finally {
      setReconciling(false);
    }
  }

  if (restoring) {
    return <p role="status">Carregando ingresso...</p>;
  }

  if (restoreFailed) {
    return (
      <section className="purchase-recovery-error" role="alert">
        <p>{message}</p>
        <button
          type="button"
          className="secondary-button"
          onClick={() => setRestoreAttempt((attempt) => attempt + 1)}
        >
          Tentar recuperar novamente
        </button>
      </section>
    );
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
        {message && <p className="field-error">{message}</p>}
        {ticket.status === 'declined' && (
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              let recoveryCleared = true;
              try {
                window.localStorage.removeItem(
                  storageKey(participantId, eventId),
                );
              } catch {
                recoveryCleared = false;
              }
              setTicket(null);
              setMessage(
                recoveryCleared
                  ? ''
                  : 'Ingresso recusado; a tentativa anterior não pôde ser removida do navegador.',
              );
              setSoldOut(false);
            }}
          >
            Tentar outro cartão
          </button>
        )}
      </section>
    );
  }

  if (purchaseStateUnknown) {
    return (
      <section className="purchase-recovery-error" role="alert">
        <p>{message || 'Não foi possível confirmar o estado da compra'}</p>
        <p>Consulte ou recarregue Meus ingressos.</p>
        <button
          type="button"
          className="secondary-button"
          disabled={reconciling}
          onClick={() => void reconcilePurchase()}
        >
          {reconciling ? 'Consultando...' : 'Consultar Meus ingressos'}
        </button>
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

function storageKey(participantId: string, eventId: string): string {
  return `catraca:purchase:${participantId}:${eventId}`;
}

function statusLabel(status: TicketPurchase['status']): string {
  const labels: Record<TicketPurchase['status'], string> = {
    pending: 'Pendente',
    confirmed: 'Confirmado',
    declined: 'Recusado',
    cancelled: 'Cancelado',
    refunded: 'Estornado',
  };
  return labels[status];
}
