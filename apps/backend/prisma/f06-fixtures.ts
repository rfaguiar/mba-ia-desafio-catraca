function fixtureId(prefix: number, suffix: number): string {
  return `00000000-0000-4000-8000-${String(
    prefix + suffix,
  ).padStart(12, '0')}`;
}

export const f06EventFixtures = [
  {
    id: fixtureId(1700, 1),
    handle: 'partner-published',
    ownerEmail: 'organizer-a@catraca.local',
    startsInDays: 30,
    location: 'F06 - published',
    capacity: 10,
    occupiedSeats: 2,
    priceCents: 10000,
    status: 'published',
  },
  {
    id: fixtureId(1700, 2),
    handle: 'partner-published-second-round',
    ownerEmail: 'organizer-a@catraca.local',
    startsInDays: 31,
    location: 'F06 - second round',
    capacity: 5,
    occupiedSeats: 0,
    priceCents: 10000,
    status: 'published',
  },
  {
    id: fixtureId(1700, 3),
    handle: 'partner-published-5',
    ownerEmail: 'organizer-a@catraca.local',
    startsInDays: 32,
    location: 'F06 - published five',
    capacity: 5,
    occupiedSeats: 0,
    priceCents: 10000,
    status: 'published',
  },
  {
    id: fixtureId(1700, 4),
    handle: 'partner-draft',
    ownerEmail: 'organizer-a@catraca.local',
    startsInDays: 33,
    location: 'F06 - draft',
    capacity: 5,
    occupiedSeats: 0,
    priceCents: 10000,
    status: 'draft',
  },
  {
    id: fixtureId(1700, 5),
    handle: 'partner-cancelled',
    ownerEmail: 'organizer-a@catraca.local',
    startsInDays: 34,
    location: 'F06 - cancelled',
    capacity: 5,
    occupiedSeats: 0,
    priceCents: 10000,
    status: 'cancelled',
  },
  {
    id: fixtureId(1700, 6),
    handle: 'partner-sold-out',
    ownerEmail: 'organizer-a@catraca.local',
    startsInDays: 35,
    location: 'F06 - sold out',
    capacity: 5,
    occupiedSeats: 5,
    priceCents: 10000,
    status: 'published',
  },
] as const;

export const f06TicketFixtures = [
  {
    id: fixtureId(1710, 1),
    handle: 'web-ticket',
    eventId: fixtureId(1700, 1),
    channel: 'web',
    participantEmail: 'participant@catraca.local',
    buyerEmail: null,
    code: 'F06-WEB-TICKET',
    status: 'confirmed',
    priceCents: 10000,
  },
  {
    id: fixtureId(1710, 2),
    handle: 'partner-ticket',
    eventId: fixtureId(1700, 1),
    channel: 'partner',
    participantEmail: null,
    buyerEmail: 'partner-ticket@example.com',
    code: 'F06-PARTNER-TICKET',
    status: 'pending',
    priceCents: 10000,
  },
  ...Array.from({ length: 5 }, (_, index) => ({
    id: fixtureId(1720, index + 1),
    handle: `sold-out-ticket-${index + 1}`,
    eventId: fixtureId(1700, 6),
    channel: 'partner',
    participantEmail: null,
    buyerEmail: `sold-out-${index + 1}@example.com`,
    code: `F06-SOLD-${index + 1}`,
    status: 'confirmed',
    priceCents: 10000,
  })),
] as const;

export const f06PendingPaymentJobId =
  '00000000-0000-4000-8000-000000001900';
