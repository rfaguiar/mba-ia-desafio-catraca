import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../../', import.meta.url);

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, root), 'utf8'));
}

test('root manifest defines a reproducible npm workspace', async () => {
  const manifest = await readJson('package.json');

  assert.equal(manifest.name, 'catraca');
  assert.equal(manifest.private, true);
  assert.equal(manifest.engines.node, '24.20.0');
  assert.deepEqual(manifest.workspaces, ['apps/backend', 'apps/web']);
  assert.deepEqual(
    Object.keys(manifest.scripts).filter((script) => ['up', 'down', 'gates'].includes(script)),
    ['up', 'down', 'gates'],
  );
});

test('workspace manifests have stable package names', async () => {
  const backend = await readJson('apps/backend/package.json');
  const web = await readJson('apps/web/package.json');

  assert.equal(backend.name, '@catraca/backend');
  assert.equal(web.name, '@catraca/web');
});
