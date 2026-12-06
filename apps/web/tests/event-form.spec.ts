import { describe, expect, test } from 'vitest';
import {
  EventFormError,
  buildCreateEventInput,
} from '../lib/event-form.js';

describe('event creation form boundary', () => {
  test('converts reais and local date without floating point arithmetic', () => {
    expect(
      buildCreateEventInput({
        name: '  Jazz no Porão  ',
        startsAt: '2027-01-20T21:00',
        location: '  Rua das Artes, 100  ',
        capacity: '80',
        price: '100,00',
      }),
    ).toEqual({
      name: 'Jazz no Porão',
      startsAt: new Date('2027-01-20T21:00').toISOString(),
      location: 'Rua das Artes, 100',
      capacity: 80,
      priceCents: 10000,
    });
  });

  test.each([
    ['price', '10,999', 'Informe um preço com até duas casas decimais.'],
    ['price', '-1,00', 'Informe um preço maior que zero.'],
    ['capacity', '2.5', 'Informe uma lotação inteira a partir de 1.'],
    ['startsAt', '', 'Informe o início do evento.'],
  ])('returns a field error for invalid %s', (field, value, message) => {
    const valid = {
      name: 'Jazz no Porão',
      startsAt: '2027-01-20T21:00',
      location: 'Rua das Artes, 100',
      capacity: '80',
      price: '100,00',
    };
    const invalid = { ...valid, [field]: value };

    expect(() => buildCreateEventInput(invalid)).toThrowError(
      new EventFormError({ [field]: message }),
    );
  });
});
