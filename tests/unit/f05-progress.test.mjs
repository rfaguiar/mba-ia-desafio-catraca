import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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

async function git(cwd, args) {
  return execute('git', args, { cwd });
}

test('F05 phase 1 starts with auditable implementation tracking', async () => {
  await execute(process.execPath, [validator], { cwd: root });
});

test('F05 tracking validator rejects unresolved audit placeholders', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'f05-progress-'));
  const progressPath = join(directory, 'progress.json');
  const diaryPath = join(directory, 'implementation-progress.md');

  try {
    await git(directory, ['init', '-b', 'master']);
    await git(directory, ['config', 'user.email', 'f05@example.com']);
    await git(directory, ['config', 'user.name', 'F05 Validator']);
    await writeFile(join(directory, 'baseline.txt'), 'baseline\n');
    await git(directory, ['add', 'baseline.txt']);
    await git(directory, ['commit', '-m', 'baseline']);
    const { stdout: base } = await git(directory, ['rev-parse', 'HEAD']);
    await git(directory, [
      'update-ref',
      'refs/remotes/origin/master',
      base.trim(),
    ]);
    await git(directory, ['checkout', '-b', 'feature/F05-negative-fixture']);
    await mkdir(
      join(directory, 'docs', 'F05-experiencia-do-participante'),
      { recursive: true },
    );
    await writeFile(
      join(
        directory,
        'docs',
        'F05-experiencia-do-participante',
        'implementation-progress.md',
      ),
      'audit seed\n',
    );
    await git(directory, ['add', 'docs']);
    await git(directory, ['commit', '-m', 'audit seed']);
    const { stdout: auditCommit } = await git(directory, [
      'rev-parse',
      '--short=7',
      'HEAD',
    ]);
    const auditHash = auditCommit.trim();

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
          `| 2 | Projeção | concluído | \`${auditHash}\` |`,
          `| 3 | Caso de uso | concluído | \`${auditHash}\` |`,
          `| 4 | Query | concluído | \`${auditHash}\` |`,
        ].join('\n'),
      );
      await assert.rejects(
        execute(process.execPath, [validator, progressPath, diaryPath], {
          cwd: directory,
        }),
        /audit placeholder/u,
      );
    }

    await writeFile(
      diaryPath,
      `| 1 | Diário de implementação | concluído | \`${auditHash}\` |`,
    );
    await assert.rejects(
      execute(process.execPath, [validator, progressPath, diaryPath], {
        cwd: directory,
      }),
      /missing step 2/u,
    );

    await writeFile(
      diaryPath,
      [
        `| 1 | Diário | concluído | \`${auditHash}\` |`,
        `| 2 | Projeção | concluído | \`${auditHash}\` |`,
        `| 3 | Caso de uso | concluído | \`${auditHash}\` |`,
        `| 4 | Query | concluído | \`${auditHash}\` |`,
      ].join('\n'),
    );
    await assert.rejects(
      execute(process.execPath, [validator, progressPath, diaryPath], {
        cwd: directory,
      }),
      /outside its scope/u,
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
      execute(process.execPath, [validator, progressPath, diaryPath], {
        cwd: directory,
      }),
      /unresolved commit/u,
    );
  } finally {
    await rm(directory, { recursive: true });
  }
});

test('F05 validator rejects omitted or misattributed validator commits', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'f05-validator-scope-'));
  const progressPath = join(directory, 'progress.json');
  const diaryPath = join(directory, 'implementation-progress.md');

  try {
    await git(directory, ['init', '-b', 'master']);
    await git(directory, ['config', 'user.email', 'f05@example.com']);
    await git(directory, ['config', 'user.name', 'F05 Validator']);
    await writeFile(join(directory, 'baseline.txt'), 'baseline\n');
    await git(directory, ['add', 'baseline.txt']);
    await git(directory, ['commit', '-m', 'baseline']);
    const { stdout: base } = await git(directory, ['rev-parse', 'HEAD']);
    await git(directory, [
      'update-ref',
      'refs/remotes/origin/master',
      base.trim(),
    ]);
    await git(directory, ['checkout', '-b', 'feature/F05-validator-scope']);
    const scopePaths = [
      'docs/prd_progress.json',
      'apps/backend/src/domain/ticket/ticket.queries.ts',
      'apps/backend/src/usecase/ticket/list-participant-tickets.usecase.ts',
      'apps/backend/src/infra/queries/ticket/ticket.prisma-queries.ts',
      'apps/backend/src/infra/http/ticket/list-participant-tickets.handler.ts',
    ];
    for (const path of scopePaths) {
      await mkdir(
        join(directory, path.slice(0, path.lastIndexOf('/'))),
        { recursive: true },
      );
      await writeFile(join(directory, path), `${path}\n`);
    }
    await git(directory, ['add', ...scopePaths]);
    await git(directory, ['commit', '-m', 'tracked feature work']);
    const { stdout: trackedCommit } = await git(directory, [
      'rev-parse',
      '--short=7',
      'HEAD',
    ]);
    const commit = trackedCommit.trim();

    await mkdir(join(directory, 'scripts'), { recursive: true });
    await writeFile(
      join(directory, 'scripts', 'validate-f05-progress.mjs'),
      'export {}\n',
    );
    await git(directory, ['add', 'scripts/validate-f05-progress.mjs']);
    await git(directory, ['commit', '-m', 'uncited validator change']);
    const { stdout: validatorCommit } = await git(directory, [
      'rev-parse',
      '--short=7',
      'HEAD',
    ]);
    await mkdir(
      join(directory, 'docs', 'F05-experiencia-do-participante'),
      { recursive: true },
    );
    await writeFile(
      join(
        directory,
        'docs',
        'F05-experiencia-do-participante',
        'implementation-progress.md',
      ),
      'audit correction\n',
    );
    await git(directory, [
      'add',
      'docs/F05-experiencia-do-participante/implementation-progress.md',
    ]);
    await git(directory, ['commit', '-m', 'audit-only correction']);
    const { stdout: auditCommit } = await git(directory, [
      'rev-parse',
      '--short=7',
      'HEAD',
    ]);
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
      writeFile(
        diaryPath,
        [1, 2, 3, 4, 5]
          .map((step) => `| ${step} | Boundary | concluído | \`${commit}\` |`)
          .join('\n'),
      ),
    ]);

    const { GITHUB_HEAD_REF: _headRef, ...environment } = process.env;
    await assert.rejects(
      execute(process.execPath, [validator, progressPath, diaryPath], {
        cwd: directory,
        env: environment,
      }),
      /omits phase commits/u,
    );
    await writeFile(
      diaryPath,
      [
        `| 1 | Boundary | concluído | \`${commit}\`, \`${validatorCommit.trim()}\` |`,
        `| 2 | Projection | concluído | \`${commit}\`, \`${auditCommit.trim()}\` |`,
        ...[3, 4, 5].map(
          (step) =>
            `| ${step} | Boundary | concluído | \`${commit}\` |`,
        ),
      ].join('\n'),
    );
    await assert.doesNotReject(
      execute(process.execPath, [validator, progressPath, diaryPath], {
        cwd: directory,
        env: environment,
      }),
    );
    await writeFile(
      diaryPath,
      [
        ...[1, 2, 3, 4, 5].map(
          (step) =>
            `| ${step} | Boundary | concluído | \`${commit}\` |`,
        ),
        `| 6 | Isolation | concluído | \`${validatorCommit.trim()}\` |`,
      ].join('\n'),
    );
    await assert.rejects(
      execute(process.execPath, [validator, progressPath, diaryPath], {
        cwd: directory,
        env: environment,
      }),
      /outside its scope/u,
    );
  } finally {
    await rm(directory, { recursive: true });
  }
}, 15_000);

test('F05 validator resolves the pull request head of a synthetic merge', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'f05-merge-'));

  try {
    await git(directory, ['init', '-b', 'master']);
    await git(directory, ['config', 'user.email', 'f05@example.com']);
    await git(directory, ['config', 'user.name', 'F05 Validator']);
    await writeFile(join(directory, 'baseline.txt'), 'baseline\n');
    await git(directory, ['add', 'baseline.txt']);
    await git(directory, ['commit', '-m', 'baseline']);
    const { stdout: base } = await git(directory, ['rev-parse', 'HEAD']);
    await git(directory, [
      'update-ref',
      'refs/remotes/origin/master',
      base.trim(),
    ]);
    await git(directory, ['checkout', '-b', 'feature/F05-merge-fixture']);
    const featurePaths = [
      'docs/F05-experiencia-do-participante/implementation-progress.md',
      'apps/backend/src/domain/ticket/ticket.queries.ts',
      'apps/backend/src/usecase/ticket/list-participant-tickets.usecase.ts',
      'apps/backend/src/infra/queries/ticket/ticket.prisma-queries.ts',
    ];
    for (const path of featurePaths) {
      await mkdir(
        join(directory, path.slice(0, path.lastIndexOf('/'))),
        { recursive: true },
      );
      await writeFile(join(directory, path), `${path}\n`);
    }
    await git(directory, ['add', 'apps', 'docs']);
    await git(directory, ['commit', '-m', 'feature work']);
    const { stdout: featureCommit } = await git(directory, [
      'rev-parse',
      '--short=7',
      'HEAD',
    ]);
    await mkdir(
      join(directory, 'docs', 'F05-experiencia-do-participante'),
      { recursive: true },
    );
    await writeFile(
      join(directory, 'docs', 'prd_progress.json'),
      JSON.stringify({
        features: {
          F05: {
            status: 'implementing',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
          },
        },
      }),
    );
    const commit = featureCommit.trim();
    await writeFile(
      join(
        directory,
        'docs',
        'F05-experiencia-do-participante',
        'implementation-progress.md',
      ),
      [1, 2, 3, 4]
        .map(
          (step) =>
            `| ${step} | Boundary | concluído | \`${commit}\` |`,
        )
        .join('\n'),
    );
    await git(directory, ['add', 'docs']);
    await git(directory, ['commit', '-m', 'audit feature']);
    await git(directory, ['checkout', 'master']);
    await git(directory, [
      'merge',
      '--no-ff',
      '--no-edit',
      'feature/F05-merge-fixture',
    ]);

    await execute(
      process.execPath,
      [
        validator,
        join(directory, 'docs', 'prd_progress.json'),
        join(
          directory,
          'docs',
          'F05-experiencia-do-participante',
          'implementation-progress.md',
        ),
      ],
      {
        cwd: directory,
        env: {
          ...process.env,
          GITHUB_HEAD_REF: 'feature/F05-merge-fixture',
        },
      },
    );

    const { stdout: integrated } = await git(directory, ['rev-parse', 'HEAD']);
    await git(directory, [
      'update-ref',
      'refs/remotes/origin/master',
      integrated.trim(),
    ]);
    await git(directory, ['checkout', '-b', 'feature/F05-phase-2']);
    const { GITHUB_HEAD_REF: _headRef, ...environment } = process.env;
    await execute(
      process.execPath,
      [
        validator,
        join(directory, 'docs', 'prd_progress.json'),
        join(
          directory,
          'docs',
          'F05-experiencia-do-participante',
          'implementation-progress.md',
        ),
      ],
      {
        cwd: directory,
        env: environment,
      },
    );
  } finally {
    await rm(directory, { recursive: true });
  }
}, 15_000);
