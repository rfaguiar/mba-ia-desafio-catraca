import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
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

test('F05 done status validates canonical evaluator evidence', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'f05-evidence-'));
  const evidenceRoot = join(
    directory,
    'docs',
    'F05-experiencia-do-participante',
  );
  const progressPath = join(directory, 'docs', 'prd_progress.json');
  const diaryPath = join(evidenceRoot, 'implementation-progress.md');
  const reportPaths = [
    'eval-report-2026-12-09T15-15-33Z.md',
    'eval-report-2026-12-09T15-57-59Z.md',
    'eval-report-2026-12-09T16-29-45Z.md',
  ];
  const screenshotPaths = [
    'eval-screenshots-2026-12-09T16-29-45Z/UI-STORE-01.png',
    'eval-screenshots-2026-12-09T16-29-45Z/E2E-NETWORK-01.png',
  ];
  const finalReportPath =
    'docs/F05-experiencia-do-participante/eval-report-2026-12-09T16-29-45Z.md';

  try {
    await git(directory, ['init']);
    await git(directory, ['branch', '-m', 'master']);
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
    await git(directory, ['checkout', '-b', 'feature/F05-evidence-fixture']);

    await mkdir(evidenceRoot, { recursive: true });
    await writeFile(diaryPath, 'audit seed\n');
    await git(directory, ['add', 'docs']);
    await git(directory, ['commit', '-m', 'audit seed']);
    const reportContents = [
      '# Eval Report\n\n**Status:** `pending`\n',
      '# Eval Report\n\n**Status:** `fail`\n',
      [
        '# Eval Report',
        '',
        '**Status:** `clean`',
        '**Items:** `28` PASS · `0` FAIL · `0` BLOCKED',
        '**ACs:** `8` ✓ verified · `0` ✗ failed · `0` ⊘ undetermined',
        '',
        `\`${screenshotPaths[0]}\``,
        `\`${screenshotPaths[1]}\``,
        '',
      ].join('\n'),
    ];
    for (const [index, path] of reportPaths.entries()) {
      await writeFile(join(evidenceRoot, path), reportContents[index]);
    }
    for (const [index, screenshotPath] of screenshotPaths.entries()) {
      await mkdir(
        join(evidenceRoot, screenshotPath.slice(0, screenshotPath.lastIndexOf('/'))),
        { recursive: true },
      );
      await writeFile(
        join(evidenceRoot, screenshotPath),
        `png-${index}\n`,
      );
    }

    const artifacts = [
      ...reportPaths.map((path, index) => [
        `docs/F05-experiencia-do-participante/${path}`,
        reportContents[index],
      ]),
      ...screenshotPaths.map((screenshotPath, index) => [
        `docs/F05-experiencia-do-participante/${screenshotPath}`,
        `png-${index}\n`,
      ]),
    ];
    const manifest = artifacts
      .map(([path, content]) =>
        `${createHash('sha256').update(content).digest('hex')}  ${path}`,
      )
      .join('\n');
    const manifestPath =
      'docs/F05-experiencia-do-participante/phase-05-step-20-sha256.txt';
    await writeFile(join(directory, manifestPath), manifest);
    await writeFile(
      progressPath,
      JSON.stringify({
        features: {
          F05: {
            status: 'done',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
            report_path:
              'docs/F05-experiencia-do-participante/eval-report-2026-12-09T16-29-45Z.md',
          },
        },
      }),
    );
    await git(directory, ['add', 'docs']);
    await git(directory, ['commit', '-m', 'evaluator evidence']);
    const { stdout: evidenceBase } = await git(directory, [
      'rev-parse',
      'HEAD',
    ]);
    await git(directory, [
      'update-ref',
      'refs/remotes/origin/master',
      evidenceBase.trim(),
    ]);
    const featurePaths = [
      'scripts/validate-f05-progress.mjs',
      'apps/backend/src/domain/ticket/ticket.queries.ts',
      'apps/backend/src/infra/queries/ticket/ticket.prisma-queries.ts',
    ];
    for (const path of featurePaths) {
      await mkdir(
        join(directory, path.slice(0, path.lastIndexOf('/'))),
        { recursive: true },
      );
      await writeFile(join(directory, path), `${path}\n`);
    }
    await git(directory, ['add', ...featurePaths]);
    await git(directory, ['commit', '-m', 'feature evidence scope']);
    const { stdout: featureHashOutput } = await git(directory, [
      'rev-parse',
      '--short=7',
      'HEAD',
    ]);
    const featureHash = featureHashOutput.trim();
    await writeFile(diaryPath, 'audit finalized\n');
    await git(directory, ['add', diaryPath]);
    await git(directory, ['commit', '-m', 'audit finalized']);
    const { stdout: auditHashOutput } = await git(directory, [
      'rev-parse',
      '--short=7',
      'HEAD',
    ]);
    const auditHash = auditHashOutput.trim();
    await writeFile(
      diaryPath,
      [1, 2, 3, 4]
        .map(
          (step) =>
            `| ${step} | Boundary | concluído | \`${featureHash}\`, \`${auditHash}\` |`,
        )
        .join('\n'),
    );

    const { GITHUB_HEAD_REF: _headRef, ...environment } = process.env;
    const executeValidator = () =>
      execute(process.execPath, [validator, progressPath, diaryPath], {
        cwd: directory,
        env: environment,
      });
    await assert.doesNotReject(executeValidator());

    await writeFile(
      join(directory, finalReportPath),
      reportContents[2].replaceAll('\n', '\r\n'),
    );
    await assert.doesNotReject(executeValidator());
    await writeFile(join(directory, finalReportPath), reportContents[2]);

    const progressWithoutReport = JSON.parse(
      JSON.stringify({
        features: {
          F05: {
            status: 'done',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
          },
        },
      }),
    );
    await writeFile(
      progressPath,
      JSON.stringify(progressWithoutReport),
    );
    await assert.rejects(executeValidator(), /requires an evaluator report/u);

    await writeFile(
      progressPath,
      JSON.stringify({
        features: {
          F05: {
            status: 'done',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
            report_path:
              'docs/F05-experiencia-do-participante/eval-report-2026-12-09T16-29-45Z.md',
          },
        },
      }),
    );
    await writeFile(
      progressPath,
      JSON.stringify({
        features: {
          F05: {
            status: 'done',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
            report_path:
              'docs/F05-experiencia-do-participante/eval-report-2026-12-09T15-57-59Z.md',
          },
        },
      }),
    );
    await assert.rejects(executeValidator(), /not the newest report/u);

    const invalidDateReportPath =
      'eval-report-2026-02-30T17-00-00Z.md';
    const invalidDateReport = reportContents[2];
    await writeFile(
      join(evidenceRoot, invalidDateReportPath),
      invalidDateReport,
    );
    await assert.rejects(executeValidator(), /report time is invalid/u);
    await rm(join(evidenceRoot, invalidDateReportPath));

    const extraReportPath =
      'eval-report-2026-12-09T17-00-00Z.md';
    const extraReport = reportContents[2];
    await writeFile(join(evidenceRoot, extraReportPath), extraReport);
    await writeFile(
      progressPath,
      JSON.stringify({
        features: {
          F05: {
            status: 'done',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
            report_path:
              'docs/F05-experiencia-do-participante/eval-report-2026-12-09T17-00-00Z.md',
          },
        },
      }),
    );
    await assert.rejects(executeValidator(), /evidence manifest omits/u);
    await rm(join(evidenceRoot, extraReportPath));

    await writeFile(
      progressPath,
      JSON.stringify({
        features: {
          F05: {
            status: 'done',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
            report_path:
              'docs/F05-experiencia-do-participante/eval-report-2026-12-09T17-00-00Z.md',
          },
        },
      }),
    );
    await assert.rejects(executeValidator(), /not the newest report/u);

    await writeFile(
      progressPath,
      JSON.stringify({
        features: {
          F05: {
            status: 'done',
            started_at: '2026-12-08T17:00:00.000Z',
            updated_at: '2026-12-08T17:01:00.000Z',
            report_path:
              'docs/F05-experiencia-do-participante/eval-report-2026-12-09T16-29-45Z.md',
          },
        },
      }),
    );
    await writeFile(
      join(directory, manifestPath),
      `${manifest}\n${createHash('sha256').update('outside').digest('hex')}  ../outside.txt`,
    );
    await assert.rejects(executeValidator(), /escapes feature scope/u);

    await writeFile(
      join(directory, manifestPath),
      manifest
        .split('\n')
        .filter((line) => !line.endsWith(screenshotPaths[1]))
        .join('\n'),
    );
    await assert.rejects(executeValidator(), /evidence manifest omits/u);

    const duplicateLine = manifest.split('\n')[0];
    await writeFile(
      join(directory, manifestPath),
      `${manifest}\n${duplicateLine}`,
    );
    await assert.rejects(executeValidator(), /checksum duplicated/u);

    const finalReportLine = manifest
      .split('\n')
      .find((line) => line.endsWith(reportPaths[2]));
    assert.ok(finalReportLine);
    const failedReport = reportContents[2].replace('`clean`', '`fail`');
    await writeFile(join(directory, finalReportPath), failedReport);
    await writeFile(
      join(directory, manifestPath),
      manifest.replace(
        finalReportLine,
        `${createHash('sha256').update(failedReport).digest('hex')}  ${finalReportPath}`,
      ),
    );
    await assert.rejects(executeValidator(), /report is not clean/u);
    await writeFile(join(directory, finalReportPath), reportContents[2]);

    const incompleteReport = reportContents[2].replace(
      '`28` PASS',
      '`27` PASS',
    );
    await writeFile(join(directory, finalReportPath), incompleteReport);
    await writeFile(
      join(directory, manifestPath),
      manifest.replace(
        finalReportLine,
        `${createHash('sha256').update(incompleteReport).digest('hex')}  ${finalReportPath}`,
      ),
    );
    await assert.rejects(executeValidator(), /item totals are incomplete/u);
    await writeFile(join(directory, finalReportPath), reportContents[2]);

    const undeterminedReport = reportContents[2].replace(
      '`0` ⊘ undetermined',
      '`1` ⊘ undetermined',
    );
    await writeFile(
      join(directory, finalReportPath),
      undeterminedReport,
    );
    await writeFile(
      join(directory, manifestPath),
      manifest.replace(
        finalReportLine,
        `${createHash('sha256').update(undeterminedReport).digest('hex')}  ${finalReportPath}`,
      ),
    );
    await assert.rejects(executeValidator(), /AC totals are incomplete/u);
    await writeFile(join(directory, finalReportPath), reportContents[2]);

    await writeFile(
      join(directory, manifestPath),
      manifest.replace(/^[0-9a-f]{64}/u, '0'.repeat(64)),
    );
    await assert.rejects(executeValidator(), /checksum mismatch/u);

    const screenshotLine = manifest
      .split('\n')
      .find((line) => line.endsWith(screenshotPaths[0]));
    assert.ok(screenshotLine);
    await writeFile(
      join(directory, manifestPath),
      manifest.replace(
        screenshotLine,
        screenshotLine.replace(/^[0-9a-f]{64}/u, '0'.repeat(64)),
      ),
    );
    await assert.rejects(executeValidator(), /checksum mismatch/u);
  } finally {
    await rm(directory, { recursive: true });
  }
}, 20_000);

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
