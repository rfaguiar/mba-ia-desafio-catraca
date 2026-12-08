import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'vitest';

const root = new URL('../../', import.meta.url);

async function read(path) {
  return readFile(new URL(path, root), 'utf8');
}

test('F05 phase 1 starts with auditable implementation tracking', async () => {
  const progress = JSON.parse(await read('docs/prd_progress.json'));
  const diary = await read(
    'docs/F05-experiencia-do-participante/implementation-progress.md',
  );

  assert.equal(progress.features.F05.status, 'implementing');
  assert.ok(progress.features.F05.started_at);
  assert.match(diary, /\| 1 \| Diário de implementação \| concluído \| `d94b870`;/);
  assert.match(diary, /`2cc56af`.*`d362240`/);
  assert.doesNotMatch(diary, /correção documental pendente/);
  assert.doesNotMatch(diary, /commit atual/);
  assert.match(diary, /git diff --check.*scan de segredos/);
  assert.equal(progress.features.F05.updated_at, '2026-12-08T17:20:00Z');
});
