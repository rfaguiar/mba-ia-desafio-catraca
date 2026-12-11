import type { Prisma } from '../generated/client/client.js';

export const f07EventFixtures = [
  {
    id: '00000000-0000-4000-8000-000000007001',
    handle: 'operational-event',
    ownerEmail: 'organizer-a@catraca.local',
    capacity: 10,
    occupiedSeats: 3,
    priceCents: 13_000,
    status: 'published',
  },
  {
    id: '00000000-0000-4000-8000-000000007002',
    handle: 'other-event',
    ownerEmail: 'organizer-b@catraca.local',
    capacity: 10,
    occupiedSeats: 1,
    priceCents: 11_000,
    status: 'published',
  },
  {
    id: '00000000-0000-4000-8000-000000007003',
    handle: 'cancelled-event',
    ownerEmail: 'organizer-a@catraca.local',
    capacity: 10,
    occupiedSeats: 0,
    priceCents: 12_000,
    status: 'cancelled',
  },
] as const;

export const f07TicketFixtures = [
  {
    id: '00000000-0000-4000-8000-000000007011',
    handle: 'ticket-unused-confirmed',
    eventId: f07EventFixtures[0].id,
    code: 'F07UNUSED1',
    status: 'confirmed',
    priceCents: 10_000,
    checkedIn: false,
    checkedInAt: null,
  },
  {
    id: '00000000-0000-4000-8000-000000007012',
    handle: 'ticket-used-confirmed',
    eventId: f07EventFixtures[0].id,
    code: 'F07USED001',
    status: 'confirmed',
    priceCents: 12_000,
    checkedIn: true,
    checkedInAt: new Date('2026-12-10T12:00:00.000Z'),
  },
  {
    id: '00000000-0000-4000-8000-000000007013',
    handle: 'ticket-pending',
    eventId: f07EventFixtures[0].id,
    code: 'F07PEND001',
    status: 'pending',
    priceCents: 9_000,
    checkedIn: false,
    checkedInAt: null,
  },
  {
    id: '00000000-0000-4000-8000-000000007014',
    handle: 'ticket-refunded',
    eventId: f07EventFixtures[0].id,
    code: 'F07REFND01',
    status: 'refunded',
    priceCents: 15_000,
    checkedIn: false,
    checkedInAt: null,
  },
  {
    id: '00000000-0000-4000-8000-000000007015',
    handle: 'ticket-declined',
    eventId: f07EventFixtures[0].id,
    code: 'F07DECL001',
    status: 'declined',
    priceCents: 9_500,
    checkedIn: false,
    checkedInAt: null,
  },
  {
    id: '00000000-0000-4000-8000-000000007021',
    handle: 'ticket-other-event',
    eventId: f07EventFixtures[1].id,
    code: 'F07OTHER01',
    status: 'confirmed',
    priceCents: 11_000,
    checkedIn: false,
    checkedInAt: null,
  },
  {
    id: '00000000-0000-4000-8000-000000007031',
    handle: 'ticket-cancelled-event',
    eventId: f07EventFixtures[2].id,
    code: 'F07CANCEL1',
    status: 'confirmed',
    priceCents: 12_000,
    checkedIn: false,
    checkedInAt: null,
  },
] as const;

export async function materializeF07Fixtures(
  transaction: Prisma.TransactionClient,
  now: Date,
  reset: boolean,
): Promise<void> {
  const eventIds = f07EventFixtures.map(({ id }) => id);
  if (reset) {
    await transaction.foundationJob.deleteMany({
      where: { ticket: { eventId: { in: eventIds } } },
    });
    await transaction.ticket.deleteMany({
      where: { eventId: { in: eventIds } },
    });
    await transaction.$executeRawUnsafe(
      'ALTER TABLE "event_cancellation_events" DISABLE TRIGGER "trg_event_cancellation_events_append_only"',
    );
    const uuids = eventIds.map((id) => `'${id}'::uuid`).join(', ');
    await transaction.$executeRawUnsafe(
      `DELETE FROM "event_cancellation_events" WHERE "event_id" IN (${uuids})`,
    );
    await transaction.$executeRawUnsafe(
      'ALTER TABLE "event_cancellation_events" ENABLE TRIGGER "trg_event_cancellation_events_append_only"',
    );
    await transaction.event.deleteMany({ where: { id: { in: eventIds } } });
  }

  for (const fixture of f07EventFixtures) {
    const owner = await transaction.user.findUniqueOrThrow({
      where: { email: fixture.ownerEmail },
    });
    const values = {
      ownerId: owner.id,
      name: fixture.handle,
      startsAt: new Date(now.getTime() + 86_400_000),
      location: 'F07 harness',
      capacity: fixture.capacity,
      occupiedSeats: fixture.occupiedSeats,
      priceCents: fixture.priceCents,
      status: fixture.status,
      cancelledAt: fixture.status === 'cancelled' ? now : null,
      cancelledById: fixture.status === 'cancelled' ? owner.id : null,
    };
    await transaction.event.upsert({
      where: { id: fixture.id },
      create: { id: fixture.id, ...values },
      update: reset ? values : {},
    });
  }
  for (const fixture of f07TicketFixtures) {
    const values = {
      eventId: fixture.eventId,
      channel: 'partner',
      participantId: null,
      buyerEmail: `${fixture.handle}@fixture.local`,
      priceCents: fixture.priceCents,
      code: fixture.code,
      status: fixture.status,
      checkedIn: fixture.checkedIn,
      checkedInAt: fixture.checkedInAt,
      createdAt: now,
    };
    await transaction.ticket.upsert({
      where: { id: fixture.id },
      create: { id: fixture.id, ...values },
      update: reset ? values : {},
    });
  }

  const cancelledFixture = f07EventFixtures.find(
    ({ status }) => status === 'cancelled',
  );
  if (!cancelledFixture) {
    throw new Error('F07 cancelled event fixture is missing');
  }
  const cancelledOwner = await transaction.user.findUniqueOrThrow({
    where: { email: cancelledFixture.ownerEmail },
  });
  await transaction.eventCancellationEvent.upsert({
    where: { eventId: cancelledFixture.id },
    create: {
      id: cancelledFixture.id,
      eventId: cancelledFixture.id,
      actorId: cancelledOwner.id,
      cancelledAt: now,
      refundedCount: 0,
      cancelledCount: 0,
    },
    update: {},
  });
}
