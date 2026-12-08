import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { TicketPrismaQueries } from '../../apps/backend/src/infra/queries/ticket/ticket.prisma-queries.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000002001';
const participantIds = [
  '00000000-0000-4000-8000-000000002002',
  '00000000-0000-4000-8000-000000002003',
] as const;
const ticketIds = [
  '00000000-0000-4000-8000-000000002011',
  '00000000-0000-4000-8000-000000002012',
  '00000000-0000-4000-8000-000000002013',
  '00000000-0000-4000-8000-000000002014',
] as const;

beforeAll(async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.ticket.deleteMany({ where: { id: { in: [...ticketIds] } } });
  await prisma.event.deleteMany({ where: { id: eventId } });
  await prisma.user.deleteMany({
    where: { id: { in: [...participantIds] } },
  });
  await prisma.user.createMany({
    data: [
      {
        id: participantIds[0],
        email: 'f05-query-participant-a@catraca.local',
        name: 'Participante F05 A',
        passwordHash: 'integration-only',
        role: 'participant',
      },
      {
        id: participantIds[1],
        email: 'f05-query-participant-b@catraca.local',
        name: 'Participante F05 B',
        passwordHash: 'integration-only',
        role: 'participant',
      },
    ],
  });

  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Ingressos próprios F05',
      startsAt: new Date('2027-02-20T21:00:00.000Z'),
      location: 'Teatro Central',
      capacity: 10,
      occupiedSeats: 0,
      priceCents: 10_000,
      status: 'published',
    },
  });
  await prisma.ticket.createMany({
    data: [
      {
        id: ticketIds[0],
        eventId,
        participantId: participantIds[0],
        channel: 'web',
        buyerEmail: null,
        priceCents: 10_000,
        code: 'F05OWN001',
        status: 'pending',
        createdAt: new Date('2027-02-10T18:00:00.000Z'),
      },
      {
        id: ticketIds[1],
        eventId,
        participantId: participantIds[0],
        channel: 'web',
        buyerEmail: null,
        priceCents: 9_000,
        code: 'F05OWN002',
        status: 'confirmed',
        createdAt: new Date('2027-02-09T18:00:00.000Z'),
      },
      {
        id: ticketIds[2],
        eventId,
        participantId: participantIds[1],
        channel: 'web',
        buyerEmail: null,
        priceCents: 10_000,
        code: 'F05OTHER1',
        status: 'confirmed',
        createdAt: new Date('2027-02-11T18:00:00.000Z'),
      },
      {
        id: ticketIds[3],
        eventId,
        participantId: null,
        channel: 'partner',
        buyerEmail: 'partner@catraca.local',
        priceCents: 10_000,
        code: 'F05PARTN1',
        status: 'confirmed',
        createdAt: new Date('2027-02-12T18:00:00.000Z'),
      },
    ],
  });
});

afterAll(async () => {
  try {
    await prisma.ticket.deleteMany({ where: { id: { in: [...ticketIds] } } });
  } finally {
    try {
      await prisma.event.deleteMany({ where: { id: eventId } });
    } finally {
      try {
        await prisma.user.deleteMany({
          where: { id: { in: [...participantIds] } },
        });
      } finally {
        await prisma.$disconnect();
      }
    }
  }
});

test('lists only the participant web tickets with a sanitized event projection', async () => {
  const queries = new TicketPrismaQueries(prisma);

  const tickets = await queries.listByParticipant(participantIds[0]);

  expect(tickets.map(({ ticketId }) => ticketId)).toEqual([
    ticketIds[0],
    ticketIds[1],
  ]);
  expect(tickets).toEqual([
    {
      ticketId: ticketIds[0],
      code: 'F05OWN001',
      status: 'pending',
      priceCents: 10_000,
      createdAt: '2027-02-10T18:00:00.000Z',
      event: {
        id: eventId,
        name: 'Ingressos próprios F05',
        startsAt: '2027-02-20T21:00:00.000Z',
        location: 'Teatro Central',
      },
    },
    {
      ticketId: ticketIds[1],
      code: 'F05OWN002',
      status: 'confirmed',
      priceCents: 9_000,
      createdAt: '2027-02-09T18:00:00.000Z',
      event: {
        id: eventId,
        name: 'Ingressos próprios F05',
        startsAt: '2027-02-20T21:00:00.000Z',
        location: 'Teatro Central',
      },
    },
  ]);
  expect(JSON.stringify(tickets)).not.toMatch(
    /participantId|buyerEmail|cardSuffix|jobId|ownerId|occupiedSeats/,
  );

  const indexes = await prisma.$queryRaw<Array<{ indexdef: string }>>`
    SELECT "indexdef"
    FROM "pg_indexes"
    WHERE "schemaname" = 'public'
      AND "tablename" = 'tickets'
      AND "indexname" = 'ix_tickets_participant_created'
  `;
  expect(indexes).toHaveLength(1);
  expect(indexes[0]?.indexdef).toContain(
    '(participant_id, created_at DESC)',
  );
  expect(indexes[0]?.indexdef).toContain('WHERE (participant_id IS NOT NULL)');

  const foreignKeys = await prisma.$queryRaw<Array<{
    constraint: string;
    definition: string;
  }>>`
    SELECT
      "conname" AS "constraint",
      pg_get_constraintdef("oid") AS "definition"
    FROM "pg_constraint"
    WHERE "conrelid" = 'tickets'::regclass
      AND "conname" IN ('fk_tickets_participant', 'fk_tickets_event')
  `;
  expect(
    Object.fromEntries(
      foreignKeys.map(({ constraint, definition }) => [
        constraint,
        definition,
      ]),
    ),
  ).toEqual({
    fk_tickets_event:
      'FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE RESTRICT',
    fk_tickets_participant:
      'FOREIGN KEY (participant_id) REFERENCES users(id) ON DELETE RESTRICT',
  });
});
