import { EventApiError } from './event-api';

export function publicationErrorMessage(error: unknown): string {
  return error instanceof EventApiError &&
    error.code === 'event_not_operable'
    ? 'Este evento não pode mais ser publicado.'
    : 'Não foi possível publicar o evento. Tente novamente.';
}
