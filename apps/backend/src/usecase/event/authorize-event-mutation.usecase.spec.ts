import { describe, expect, test } from 'vitest';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { AuthorizeEventMutationUseCase } from './authorize-event-mutation.usecase.js';

const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

describe('AuthorizeEventMutationUseCase', () => {
  test('returns the trusted organizer principal', async () => {
    await expect(
      new AuthorizeEventMutationUseCase().execute({
        principal: organizer,
        eventId: '9D75A8AA-9A2D-4A93-89F4-7522E4EF08DD',
      }),
    ).resolves.toBe(organizer);
  });

  test('rejects a visitor before validating the event id', async () => {
    await expect(
      new AuthorizeEventMutationUseCase().execute({
        principal: null,
        eventId: 'event-inexistente',
      }),
    ).rejects.toMatchObject({
      code: 'unauthenticated',
      status: 401,
    });
  });

  test('rejects a participant before validating the event id', async () => {
    await expect(
      new AuthorizeEventMutationUseCase().execute({
        principal: { ...organizer, role: 'participant' },
        eventId: 'event-inexistente',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      status: 403,
    });
  });

  test('returns not_found for an organizer with a malformed event id', async () => {
    await expect(
      new AuthorizeEventMutationUseCase().execute({
        principal: organizer,
        eventId: 'event-inexistente',
      }),
    ).rejects.toMatchObject({
      code: 'not_found',
      status: 404,
      details: undefined,
    });
  });
});
