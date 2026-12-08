import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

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
if (!/\|\s*1\s*\|\s*Diário de implementação\s*\|\s*concluído\s*\|/u.test(diary)) {
  throw new Error('F05 implementation diary is missing step 1 completion');
}
if (
  /(?:correção|commit)[^|]*(?:pendente|atual|deste slice|desta cadeia)/isu.test(
    diary,
  )
) {
  throw new Error('audit placeholder remains in F05 diary');
}

console.log('F05 progress tracking is auditable');
