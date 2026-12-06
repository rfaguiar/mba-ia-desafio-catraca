import { describe, expect, test } from 'vitest';
import {
  buildCreateEventInput,
  buildEditEventInput,
  EventFormError,
  eventToFormValues,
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

  test('builds controlled edit values without floating point price loss', () => {
    const values = eventToFormValues({
      name: 'Jazz no Porão',
      startsAt: '2027-01-20T21:00:00.000Z',
      location: 'Rua das Artes, 100',
      capacity: 10,
      priceCents: 10001,
    });

    expect(values).toEqual({
      name: 'Jazz no Porão',
      startsAt: '2027-01-20T21:00',
      location: 'Rua das Artes, 100',
      capacity: '10',
      price: '100,01',
    });
    expect(buildEditEventInput({ ...values, capacity: '12' })).toEqual({
      name: 'Jazz no Porão',
      startsAt: '2027-01-20T21:00:00.000Z',
      location: 'Rua das Artes, 100',
      capacity: 12,
      priceCents: 10001,
    });
  });

  test('preserves the stored instant in a non-UTC browser timezone', () => {
    const previousTimezone = process.env['TZ'];
    process.env['TZ'] = 'America/Sao_Paulo';
    try {
      const values = eventToFormValues({
        name: 'Jazz no Porão',
        startsAt: '2027-01-20T21:00:00.000Z',
        location: 'Rua das Artes, 100',
        capacity: 10,
        priceCents: 10000,
      });

      expect(values.startsAt).toBe('2027-01-20T18:00');
      expect(
        buildEditEventInput(values, {
          formValue: values.startsAt,
          isoValue: '2027-01-20T21:00:45.123Z',
        }).startsAt,
      ).toBe(
        '2027-01-20T21:00:45.123Z',
      );
      expect(
        buildEditEventInput({
          ...values,
          startsAt: '2027-01-20T19:00',
        }).startsAt,
      ).toBe(
        '2027-01-20T22:00:00.000Z',
      );
    } finally {
      if (previousTimezone === undefined) {
        delete process.env['TZ'];
      } else {
        process.env['TZ'] = previousTimezone;
      }
    }
  });

  test('round-trips an unchanged instant during a DST fold', () => {
    const previousTimezone = process.env['TZ'];
    process.env['TZ'] = 'America/New_York';
    try {
      const original = '2027-11-07T06:30:00.000Z';
      const values = eventToFormValues({
        name: 'Evento DST',
        startsAt: original,
        location: 'Nova York',
        capacity: 10,
        priceCents: 10000,
      });
      expect(
        buildEditEventInput(values, {
          formValue: values.startsAt,
          isoValue: original,
        }).startsAt,
      ).toBe(
        original,
      );
    } finally {
      if (previousTimezone === undefined) {
        delete process.env['TZ'];
      } else {
        process.env['TZ'] = previousTimezone;
      }
    }
  });
});
