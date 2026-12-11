import { describe, expect, test } from 'vitest';
import { EventCancellationEvent } from './event-cancellation-event.entity.js';
import { EventCancellation } from './event-cancellation.vo.js';

const eventId = '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1';
const actorId = '123e4567-e89b-42d3-a456-426614174000';
const cancelledAt = new Date('2027-01-10T18:00:00.000Z');

describe('EventCancellationEvent', () => {
  test('creates durable event.cancelled.v1 from a cancellation value', () => {
    const cancellation = EventCancellation.create({
      eventId,
      cancelledAt,
      refundedCount: 2,
      cancelledCount: 1,
    });
    const event = EventCancellationEvent.create({
      cancellation,
      actorId,
    });

    expect(event).toMatchObject({
      type: 'event.cancelled.v1',
      eventId,
      occurredAt: cancelledAt,
      actorId,
      refundedCount: 2,
      cancelledCount: 1,
      aggregateVersion: 1,
    });
    expect(event.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  test('restores the durable identity and content', () => {
    const id = '5b1b07b1-f5a4-4d6f-9e55-a9df9ef6d3f2';
    const event = EventCancellationEvent.restore({
      id,
      eventId,
      actorId,
      occurredAt: cancelledAt,
      refundedCount: 2,
      cancelledCount: 1,
    });

    expect(event).toMatchObject({
      id,
      type: 'event.cancelled.v1',
      eventId,
      actorId,
      occurredAt: cancelledAt,
      refundedCount: 2,
      cancelledCount: 1,
      aggregateVersion: 1,
    });
  });

  test('preserves durable identity and payload as separate concerns', () => {
    const id = '5b1b07b1-f5a4-4d6f-9e55-a9df9ef6d3f2';
    const event = EventCancellationEvent.restore({
      id,
      eventId,
      actorId,
      occurredAt: cancelledAt,
      refundedCount: 2,
      cancelledCount: 1,
    });
    const sameEvent = EventCancellationEvent.restore({
      id,
      eventId,
      actorId,
      occurredAt: cancelledAt,
      refundedCount: 2,
      cancelledCount: 1,
    });
    const differentEvent = EventCancellationEvent.restore({
      id: 'cde7fb3f-fbf7-4fb7-b6aa-dc2b8b4ce52d',
      eventId,
      actorId,
      occurredAt: cancelledAt,
      refundedCount: 2,
      cancelledCount: 1,
    });

    event.occurredAt.setUTCFullYear(2020);

    expect(event.equals(sameEvent)).toBe(true);
    expect(event.equals(differentEvent)).toBe(false);
    expect(event).toMatchObject({
      id,
      type: 'event.cancelled.v1',
      eventId,
      actorId,
      occurredAt: cancelledAt,
      refundedCount: 2,
      cancelledCount: 1,
      aggregateVersion: 1,
    });
  });

  test('cannot be serialized as an entity', () => {
    const event = EventCancellationEvent.create({
      cancellation: EventCancellation.create({
        eventId,
        cancelledAt,
        refundedCount: 2,
        cancelledCount: 1,
      }),
      actorId,
    });

    expect(() => JSON.stringify(event)).toThrow(
      'Do not serialize EventCancellationEvent directly.',
    );
  });
});
