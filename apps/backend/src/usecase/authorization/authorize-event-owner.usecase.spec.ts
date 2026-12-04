import { describe, expect, test } from 'vitest';
import { ForbiddenError } from '../../domain/_shared/errors.js';
import { EventOwnershipAuthorizer } from '../../domain/authorization/event-ownership.gateway.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { AuthorizeEventOwnerUseCase } from './authorize-event-owner.usecase.js';

const owner: ResolveSessionPrincipal = {
  id: 'organizer-a',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

describe('AuthorizeEventOwnerUseCase', () => {
  const useCase = new AuthorizeEventOwnerUseCase(
    new EventOwnershipAuthorizer(),
  );

  test('allows the organizer who owns the resource', async () => {
    await expect(
      useCase.execute({ principal: owner, ownerId: owner.id }),
    ).resolves.toEqual({ authorized: true });
  });

  test.each([
    ['a foreign organizer', { ...owner, id: 'organizer-b' }],
    [
      'a participant',
      { ...owner, id: 'participant', role: 'participant' as const },
    ],
    ['a visitor', null],
  ])('rejects %s without resource data', async (_label, principal) => {
    const resource = {
      ownerId: owner.id,
      name: 'Resource that must remain private',
    };

    const result = useCase.execute({
      principal,
      ownerId: resource.ownerId,
    });

    await expect(result).rejects.toBeInstanceOf(ForbiddenError);
    await expect(result).rejects.toMatchObject({ code: 'forbidden' });
    await expect(result).rejects.toMatchObject({ details: undefined });
  });
});
