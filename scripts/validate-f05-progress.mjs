import { execFile, spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);

const [progressPath = 'docs/prd_progress.json', diaryPath =
  'docs/F05-experiencia-do-participante/implementation-progress.md'] =
  process.argv.slice(2);

const { stdout: currentBranch } = await execute('git', [
  'branch',
  '--show-current',
]);
const sourceBranch = process.env['GITHUB_HEAD_REF'] ?? currentBranch.trim();
if (!/^feature\/F05-/iu.test(sourceBranch)) {
  console.log(`F05 progress gate skipped for branch ${sourceBranch || 'detached'}`);
  process.exit(0);
}

const [progressSource, diary] = await Promise.all([
  readFile(resolve(progressPath), 'utf8'),
  readFile(resolve(diaryPath), 'utf8'),
]);
const progress = JSON.parse(progressSource).features?.F05;

if (!progress) throw new Error('F05 progress entry is missing');
if (!['implementing', 'implemented', 'done'].includes(progress.status)) {
  throw new Error(`F05 progress is not active, received ${progress.status}`);
}
if (
  !progress.started_at ||
  !progress.updated_at ||
  Date.parse(progress.updated_at) <= Date.parse(progress.started_at)
) {
  throw new Error('F05 progress timestamps are not auditable');
}
for (const step of [1, 2, 3, 4]) {
  if (
    !new RegExp(
      `\\|\\s*${step}\\s*\\|[^|]+\\|\\s*concluído\\s*\\|`,
      'u',
    ).test(diary)
  ) {
    throw new Error(`F05 implementation diary is missing step ${step} completion`);
  }
}
if (
  /(?:correção|commit)[^|]*(?:pendente|atual|deste slice|desta cadeia)/isu.test(
    diary,
  )
) {
  throw new Error('audit placeholder remains in F05 diary');
}

const commitHashes = diary
  .split(/\r?\n/u)
  .filter((line) => /^\|\s*\d+\s*\|/u.test(line))
  .flatMap((line) => {
    const commitColumn = line.split('|')[4] ?? '';
    const hashes = [
      ...commitColumn.matchAll(/`([0-9a-f]{7,40})`/giu),
    ].map((match) => match[1]);
    if (hashes.length === 0) {
      throw new Error('F05 diary step has no resolvable commit reference');
    }
    return hashes;
  });

const uniqueCommitHashes = [...new Set(commitHashes)];
const objectCheck = spawnSync(
  'git',
  ['cat-file', '--batch-check=%(objectname) %(objecttype)'],
  {
    encoding: 'utf8',
    input: `${uniqueCommitHashes.map((hash) => `${hash}^{commit}`).join('\n')}\n`,
  },
);
if (objectCheck.status !== 0) {
  throw new Error('unable to verify commit references in F05 diary');
}
const checkedObjects = objectCheck.stdout
  .trim()
  .split(/\r?\n/u)
  .filter(Boolean);
if (
  checkedObjects.length !== uniqueCommitHashes.length ||
  checkedObjects.some((object) => !object.endsWith(' commit'))
) {
  throw new Error('unresolved commit reference in F05 diary');
}

let baseBranch = 'origin/master';
try {
  await execute('git', ['rev-parse', '--verify', 'origin/master']);
} catch {
  baseBranch = 'master';
}
const phaseHead = process.env['GITHUB_HEAD_REF'] ? 'HEAD^2' : 'HEAD';
try {
  await execute('git', ['rev-parse', '--verify', phaseHead]);
} catch {
  throw new Error(`unable to resolve F05 phase head: ${phaseHead}`);
}
const { stdout: base } = await execute('git', [
  'merge-base',
  phaseHead,
  baseBranch,
]);
const { stdout: history } = await execute('git', [
  'log',
  `${base.trim()}..${phaseHead}`,
  '--format=%h',
]);
const { stdout: headFiles } = await execute('git', [
  'diff-tree',
  '--no-commit-id',
  '--name-only',
  '-r',
  phaseHead,
]);
const auditPaths = [
  /^docs\//u,
  /^scripts\/gates\.mjs$/u,
  /^scripts\/validate-f05-progress\.mjs$/u,
  /^tests\/unit\/f05-progress\.test\.mjs$/u,
];
const headIsAuditOnly = headFiles
  .trim()
  .split(/\r?\n/u)
  .filter(Boolean)
  .every((path) => auditPaths.some((pattern) => pattern.test(path)));
const previousCommits = history
  .trim()
  .split(/\r?\n/u)
  .filter(Boolean)
  .slice(headIsAuditOnly ? 1 : 0);
const citedCommits = new Set(commitHashes);
const missingCommits = previousCommits.filter((hash) => !citedCommits.has(hash));
if (missingCommits.length > 0) {
  throw new Error(
    `F05 diary omits phase commits: ${missingCommits.join(', ')}`,
  );
}

console.log('F05 progress tracking is auditable');
