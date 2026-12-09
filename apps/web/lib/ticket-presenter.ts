const ticketStatusLabels = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  declined: 'Recusado',
  cancelled: 'Cancelado',
  refunded: 'Estornado',
} as const;

export function presentTicketStatus(status: string): string {
  if (Object.hasOwn(ticketStatusLabels, status)) {
    return ticketStatusLabels[status as keyof typeof ticketStatusLabels];
  }
  return status;
}
