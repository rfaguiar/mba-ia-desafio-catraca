export const f05AccountFixtures = [
  {
    email: 'participant-a@catraca.local',
    name: 'Participante A',
    role: 'participant',
  },
  {
    email: 'participant-b@catraca.local',
    name: 'Participante B',
    role: 'participant',
  },
] as const;

export const f05PublishedAvailableEventId =
  '00000000-0000-4000-8000-000000000102';

export const f05TicketFixtures = [
  {
    id: '00000000-0000-4000-8000-000000000301',
    participantEmail: 'participant-a@catraca.local',
    code: 'F05-A-PENDING-0001',
    status: 'pending',
    cardSuffix: '0001',
  },
  {
    id: '00000000-0000-4000-8000-000000000302',
    participantEmail: 'participant-a@catraca.local',
    code: 'F05-A-CONFIRMED-0002',
    status: 'confirmed',
    cardSuffix: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000303',
    participantEmail: 'participant-b@catraca.local',
    code: 'F05-B-PRIVATE-0003',
    status: 'confirmed',
    cardSuffix: null,
  },
] as const;

export const f05PendingPaymentJobId =
  '00000000-0000-4000-8000-000000001301';
