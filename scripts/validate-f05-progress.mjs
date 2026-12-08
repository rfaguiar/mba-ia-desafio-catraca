import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);

const [progressPath = 'docs/prd_progress.json', diaryPath =
  'docs/F05-experiencia-do-participante/implementation-progress.md'] =
  process.argv.slice(2);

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

for (const hash of new Set(commitHashes)) {
  try {
    await execute('git', ['rev-parse', '--verify', `${hash}^{commit}`]);
  } catch {
    throw new Error(`unresolved commit reference in F05 diary: ${hash}`);
  }
}

const { stdout: base } = await execute('git', ['merge-base', 'HEAD', 'master']);
const { stdout: history } = await execute('git', [
  'log',
  `${base.trim()}..HEAD`,
  '--format=%h',
]);
const previousCommits = history
  .trim()
  .split(/\r?\n/u)
  .filter(Boolean)
  .slice(1);
const citedCommits = new Set(commitHashes);
const missingCommits = previousCommits.filter((hash) => !citedCommits.has(hash));
if (missingCommits.length > 0) {
  throw new Error(
    `F05 diary omits phase commits: ${missingCommits.join(', ')}`,
  );
}

console.log('F05 progress tracking is auditable');
