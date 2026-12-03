import { expect, test } from 'vitest';
import { workspacePackage } from '../quality.js';

test('loads the web workspace with the shared test environment', () => {
  expect(workspacePackage).toBe('@catraca/web');
  expect(process.env['WEB_BASE_URL']).toBe('http://127.0.0.1:3000');
});
