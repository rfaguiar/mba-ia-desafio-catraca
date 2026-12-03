import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const repositoryRoot = resolve(import.meta.dirname, '..');
const skipped = new Set([
  'package-lock.json',
  '.env.test',
  'apps/backend/.env.example',
  'apps/web/.env.example',
  'docs/F01-fundacao-da-plataforma-e-harness/implementation-progress.md',
]);

const patterns = [
  { name: 'private-key', expression: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'github-token', expression: /gh[pousr]_[A-Za-z0-9_]{30,}/ },
  { name: 'aws-access-key', expression: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    name: 'google-api-key',
    expression: /\bAIza[0-9A-Za-z_-]{35}\b/,
  },
  {
    name: 'jwt',
    expression: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  },
];

const paths = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  {
  cwd: repositoryRoot,
  encoding: 'utf8',
  },
)
  .split('\0')
  .filter(Boolean)
  .filter((path) => !skipped.has(path))
  .filter((path) => existsSync(resolve(repositoryRoot, path)));

const findings = [];

for (const path of paths) {
  if (path.startsWith('dist/') || path.includes('/dist/')) continue;

  const content = readFileSync(resolve(repositoryRoot, path), 'utf8');
  for (const pattern of patterns) {
    if (pattern.expression.test(content)) {
      findings.push(`${pattern.name}: ${path}`);
    }
  }
}

if (findings.length > 0) {
  console.error('Possíveis segredos encontrados:');
  for (const finding of findings) console.error(`- ${finding}`);
  process.exitCode = 1;
} else {
  console.log('Scan de segredos: nenhum padrão acionável encontrado.');
}
