import { describe, expect, test } from 'vitest';
import { EventApiError } from '../lib/event-api.js';
import { publicationErrorMessage } from '../lib/event-publication.js';

describe('event publication feedback', () => {
  test('maps an already completed publication without exposing details', () => {
    const error = new EventApiError(409, 'event_not_operable');

    expect(publicationErrorMessage(error)).toBe(
      'Este evento não pode mais ser publicado.',
    );
  });

  test('keeps unexpected publication failures generic', () => {
    expect(publicationErrorMessage(new Error('private transport error'))).toBe(
      'Não foi possível publicar o evento. Tente novamente.',
    );
  });
});
