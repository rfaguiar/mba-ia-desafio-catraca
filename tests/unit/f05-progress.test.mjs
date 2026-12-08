import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'vitest';

const root = new URL('../../', import.meta.url);

async function read(path) {
  return readFile(new URL(path, root), 'utf8');
}

function validateDiary(diary) {
  if (/correção[^|]*pendente|commit[^|]*atual/isu.test(diary)) {
    throw new Error('audit placeholder remains in F05 diary');
  }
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
  validateDiary(diary);
  assert.match(diary, /git diff --check.*scan de segredos/);
  assert.ok(
    Date.parse(progress.features.F05.updated_at) >
      Date.parse(progress.features.F05.started_at),
  );
});

test('F05 tracking validator rejects unresolved audit placeholders', () => {
  for (const placeholder of [
      'correção pendente',
      'CORREÇÃO PENDENTE',
      'correção\npendente',
      'commit atual',
  ]) {
      assert.throws(
        () => validateDiary(`| 1 | Diário de implementação | ${placeholder} |`),
        /audit placeholder/,
      );
  }
});
