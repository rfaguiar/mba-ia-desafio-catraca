import { describe, expect, test } from 'vitest';
import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { EventOperationsQueries } from '../../domain/check-in/event-operations.queries.js';
import { OperationalSnapshot } from '../../domain/check-in/operational-snapshot.vo.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import { GetOperationalPanelUseCase } from './get-operational-panel.usecase.js';

const eventId = '00000000-0000-4000-8000-000000007001';
const organizer = {
  id: '00000000-0000-4000-8000-000000007100',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer' as const,
};
const snapshot = OperationalSnapshot.create({
  eventId,
  eventStatus: 'published',
  confirmed: 2,
  pending: 1,
  checkIns: 1,
  availableSeats: 7,
  revenueCents: 22_000,
  refunded: 1,
  checkedAt: new Date('2026-12-10T12:00:00.000Z'),
});

describe('operational panel authorization', () => {
  test('requires a trusted organizer principal', async () => {
    const useCase = createUseCase(snapshot);

    await expect(
      useCase.execute({ principal: null, eventId }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(
      useCase.execute({
        principal: { ...organizer, role: 'participant' },
        eventId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  test('returns a public DTO only for an owned persisted event', async () => {
    const useCase = createUseCase(snapshot);

    await expect(
      useCase.execute({ principal: organizer, eventId }),
    ).resolves.toEqual({
      eventId,
      eventStatus: 'published',
      confirmed: 2,
      pending: 1,
      checkIns: 1,
      availableSeats: 7,
      revenueCents: 22_000,
      refunded: 1,
      checkedAt: '2026-12-10T12:00:00.000Z',
    });
  });

  test('keeps missing and foreign event access neutral', async () => {
    const useCase = createUseCase(null);

    await expect(
      useCase.execute({ principal: organizer, eventId }),
    ).rejects.toBeInstanceOf(EventNotFoundError);
    await expect(
      useCase.execute({ principal: organizer, eventId: 'not-an-id' }),
    ).rejects.toBeInstanceOf(EventNotFoundError);
  });
});

function createUseCase(
  snapshot: OperationalSnapshot | null,
): GetOperationalPanelUseCase {
  const queries: EventOperationsQueries = {
    isOwned: async () => snapshot !== null,
    getSnapshot: async () => snapshot,
  };
  return new GetOperationalPanelUseCase(queries);
}
