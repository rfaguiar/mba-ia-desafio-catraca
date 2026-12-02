import { expect, test } from '@playwright/test';

test('loads local E2E endpoints from test configuration', () => {
  expect(process.env['WEB_BASE_URL']).toBe('http://127.0.0.1:3000');
  expect(process.env['BACKEND_BASE_URL']).toBe('http://127.0.0.1:4000');
});
