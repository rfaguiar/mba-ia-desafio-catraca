import type { EventCancellation } from './event-cancellation.vo.js';

export type EventCancellationRepositoryInput = Readonly<{
  eventId: string;
  actorId: string;
  cancelledAt: Date;
}>;

export type EventCancellationRepositoryResult = Readonly<{
  cancellation: EventCancellation;
  idempotent: boolean;
}>;

export interface EventCancellationRepository {
  cancel(
    input: EventCancellationRepositoryInput,
  ): Promise<EventCancellationRepositoryResult | null>;
}
