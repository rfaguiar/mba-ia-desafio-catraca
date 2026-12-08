import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { test } from 'vitest';

const execute = promisify(execFile);
const root = new URL('../../', import.meta.url);
const validator = fileURLToPath(
  new URL('scripts/validate-f05-progress.mjs', root),
);

test('F05 phase 1 starts with auditable implementation tracking', async () => {
  await execute(process.execPath, [validator], { cwd: root });
});

test('F05 tracking validator rejects unresolved audit placeholders', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'f05-progress-'));
  const progressPath = join(directory, 'progress.json');
  const diaryPath = join(directory, 'implementation-progress.md');

  try {
    await Promise.all([
      writeFile(
        progressPath,
        JSON.stringify({
          features: {
            F05: {
              status: 'implementing',
              started_at: '2026-12-08T17:00:00.000Z',
              updated_at: '2026-12-08T17:01:00.000Z',
            },
          },
        }),
      ),
      writeFile(diaryPath, '| 1 | Diário de implementação | concluído |'),
    ]);

    for (const placeholder of [
      'CORREÇÃO\\nPENDENTE',
      'commit deste slice',
      'correção desta cadeia',
    ]) {
      await writeFile(
        diaryPath,
        [
          `| 1 | Diário | concluído | ${placeholder} |`,
          '| 2 | Projeção | concluído | `d94b870` |',
          '| 3 | Caso de uso | concluído | `d94b870` |',
          '| 4 | Query | concluído | `d94b870` |',
        ].join('\n'),
      );
      await assert.rejects(
        execute(process.execPath, [
          validator,
          progressPath,
          diaryPath,
        ]),
        /audit placeholder/u,
      );
    }

    await writeFile(
      diaryPath,
      '| 1 | Diário de implementação | concluído | `d94b870` |',
    );
    await assert.rejects(
      execute(process.execPath, [
        validator,
        progressPath,
        diaryPath,
      ]),
      /missing step 2/u,
    );

    await writeFile(
      diaryPath,
      [
        '| 1 | Diário de implementação | concluído | `deadbee` |',
        '| 2 | Projeção | concluído | `deadbee` |',
        '| 3 | Caso de uso | concluído | `deadbee` |',
        '| 4 | Query | concluído | `deadbee` |',
      ].join('\n'),
    );
    await assert.rejects(
      execute(process.execPath, [
        validator,
        progressPath,
        diaryPath,
      ]),
      /unresolved commit/u,
    );
  } finally {
    await rm(directory, { recursive: true });
  }
});
