import { describe, expect, test, vi } from 'vitest';
import type {
  PurchaseEventTermsQueries,
  PurchaseEventTermsSnapshot,
} from '../../domain/event/purchase-event-terms.queries.js';
import { GetPurchaseEventTermsUseCase } from './get-purchase-event-terms.usecase.js';

const observedAt = new Date('2026-12-06T12:00:00.000Z');
const published: PurchaseEventTermsSnapshot = {
  eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
  status: 'published',
  capacity: 10,
  occupiedSeats: 3,
  availableSeats: 7,
  priceCents: 10000,
};

describe('GetPurchaseEventTermsUseCase', () => {
  test('returns immutable current terms for a published event', async () => {
    const queries = createQueries(published);

    const terms = await createUseCase(queries).execute({
      eventId: published.eventId,
    });

    expect(terms).toEqual({
      ...published,
      observedAt: observedAt.toISOString(),
    });
    expect(Object.isFrozen(terms)).toBe(true);
    expect(queries.getPublishedTerms).toHaveBeenCalledWith(published.eventId);
  });

  test('normalizes an uppercase UUID before querying', async () => {
    const queries = createQueries(published);

    await createUseCase(queries).execute({
      eventId: published.eventId.toUpperCase(),
    });

    expect(queries.getPublishedTerms).toHaveBeenCalledWith(published.eventId);
  });

  test('preserves a previous snapshot after the current price changes', async () => {
    let current = published;
    const queries = {
      getPublishedTerms: vi.fn(async () => current),
    };
    const useCase = createUseCase(queries);
    const previous = await useCase.execute({ eventId: published.eventId });

    current = { ...published, priceCents: 12000 };
    const next = await useCase.execute({ eventId: published.eventId });

    expect(previous.priceCents).toBe(10000);
    expect(next.priceCents).toBe(12000);
    expect(previous).not.toBe(next);
  });

  test.each(['draft', 'cancelled', 'missing'])(
    'hides a non-purchasable %s event as not_found',
    async () => {
      const queries = createQueries(null);

      await expect(
        createUseCase(queries).execute({ eventId: 'event-id' }),
      ).rejects.toMatchObject({
        code: 'not_found',
        status: 404,
        details: undefined,
      });
      expect(queries.getPublishedTerms).not.toHaveBeenCalled();
    },
  );
});

function createUseCase(
  queries: PurchaseEventTermsQueries,
): GetPurchaseEventTermsUseCase {
  return new GetPurchaseEventTermsUseCase(queries, () => observedAt);
}

function createQueries(
  snapshot: PurchaseEventTermsSnapshot | null,
): PurchaseEventTermsQueries & {
  getPublishedTerms: ReturnType<typeof vi.fn>;
} {
  return {
    getPublishedTerms: vi.fn(async () => snapshot),
  };
}
