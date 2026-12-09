import { describe, expect, test } from 'vitest';
import {
  authenticationPath,
  safeLocalDestination,
} from '../lib/navigation.js';

describe('safeLocalDestination', () => {
  test.each([
    ['/organizer', '/organizer'],
    ['/login?next=%2Forganizer', '/login?next=%2Forganizer'],
    ['/', '/'],
  ])('keeps the local destination %s', (value, expected) => {
    expect(safeLocalDestination(value)).toBe(expected);
  });

  test.each([
    undefined,
    '',
    'https://attacker.example/phishing',
    '//attacker.example/phishing',
    '/\\attacker.example/phishing',
    '/\t/[',
  ])('falls back for an unsafe destination %s', (value) => {
    expect(safeLocalDestination(value)).toBe('/');
  });
});

describe('authenticationPath', () => {
  test('preserves a local event destination through auth switches', () => {
    expect(authenticationPath('/login', '/#event-available')).toBe(
      '/login?next=%2F%23event-available',
    );
    expect(authenticationPath('/register', '/#event-available')).toBe(
      '/register?next=%2F%23event-available',
    );
  });

  test('sanitizes an external destination before embedding it', () => {
    expect(authenticationPath('/login', 'https://attacker.example')).toBe(
      '/login?next=%2F',
    );
  });
});
