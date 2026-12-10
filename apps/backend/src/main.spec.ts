import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from 'vitest';
import { resolveAuthorizationFixturePath } from './main.js';

const repositoryRoot = resolve(import.meta.dirname, '../../..');
const expected = resolve(
  repositoryRoot,
  'tests/fixtures/f02/authorization-resources.json',
);

test.each(['apps/backend/src/main.ts', 'apps/backend/dist/src/main.js'])(
  'resolves authorization resources independently of %s runtime layout',
  (modulePath) => {
    const moduleUrl = pathToFileURL(
      resolve(repositoryRoot, modulePath),
    ).href;

    expect(resolveAuthorizationFixturePath(moduleUrl)).toBe(expected);
  },
);
