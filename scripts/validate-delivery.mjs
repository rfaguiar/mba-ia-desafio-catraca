import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const [readme, agents, workflow, fixtureText] = await Promise.all([
  read('README.md'),
  read('AGENTS.md'),
  read('.github/workflows/foundation.yml'),
  read('tests/fixtures/foundation/artifact-report.json'),
]);

for (const required of [
  'npm run up',
  'npm run down',
  'npm run down -- --purge',
  'npm run gates',
  'organizer-a@catraca.local',
  'organizer-b@catraca.local',
  'participant@catraca.local',
  'catraca-local-partner-api-key-v1',
  'https://github.com/rfaguiar/mba-ia-desafio-catraca/pulls',
]) {
  if (!readme.includes(required)) {
    throw new Error(`README sem evidência obrigatória: ${required}`);
  }
}

for (const required of ['npm run up', 'npm run down', 'npm run gates', 'README.md']) {
  if (!agents.includes(required)) {
    throw new Error(`AGENTS.md sem índice obrigatório: ${required}`);
  }
}

if (!workflow.includes('npm run gates') || !workflow.includes('fetch-depth: 0')) {
  throw new Error('A workflow de fundação não executa gates sobre histórico completo.');
}

const fixture = JSON.parse(fixtureText);
if (!Array.isArray(fixture.wave) || fixture.wave.length < 2) {
  throw new Error('A fixture deve representar pelo menos dois PRs de wave.');
}
for (const pullRequest of fixture.wave) {
  if (!pullRequest.merged || !pullRequest.url) {
    throw new Error('Todo PR da fixture de wave deve estar mesclado e vinculado.');
  }
}
for (const first of fixture.wave) {
  for (const other of fixture.wave) {
    if (first.number === other.number) continue;
    if (first.firstCommitAt >= other.lastCommitAt) {
      throw new Error('A fixture não comprova sobreposição temporal da wave.');
    }
  }
}

const branch = execFileSync('git', ['branch', '--show-current'], {
  cwd: root,
  encoding: 'utf8',
}).trim();
if (
  branch &&
  branch !== 'master' &&
  !/^(?:feature|fix)\/F\d{2}-[a-z0-9-]+$/.test(branch) &&
  !/^merge\/wave-\d+-[a-z0-9-]+$/.test(branch)
) {
  throw new Error(`Branch fora da convenção: ${branch}`);
}

const recentSubjects = execFileSync(
  'git',
  ['log', '-30', '--no-merges', '--pretty=%s', '--grep=F01'],
  { cwd: root, encoding: 'utf8' },
)
  .split(/\r?\n/)
  .filter(Boolean);
if (
  recentSubjects.length === 0 ||
  recentSubjects.some(
    (subject) =>
      !/^(feat|fix|test|refactor|docs|chore|build|ci)\(F01\): /.test(subject),
  )
) {
  throw new Error('O histórico recente de F01 não segue Conventional Commits.');
}

console.log('Entrega F01: CI, links, branch e histórico verificáveis.');
