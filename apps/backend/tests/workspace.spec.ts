import { expect, test } from 'vitest';
import { workspacePackage } from '../quality.js';

test('loads the backend workspace with the shared test environment', () => {
  expect(workspacePackage).toBe('@catraca/backend');
  expect(process.env['BACKEND_BASE_URL']).toBe('http://127.0.0.1:4000');
});
