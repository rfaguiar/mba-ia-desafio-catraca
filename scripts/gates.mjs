import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { runDown } from './down.mjs';
import { runUp } from './up.mjs';

const repositoryRoot = resolve(import.meta.dirname, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const gateEnvironment = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL:
    process.env['DATABASE_URL'] ??
    'postgresql://catraca:catraca@127.0.0.1:5433/catraca?schema=public',
};

const staticGates = [
  ['prisma', [npm, ['run', 'prisma:generate', '--workspace', '@catraca/backend']]],
  ['lint', [npm, ['run', 'lint']]],
  ['typecheck', [npm, ['run', 'typecheck']]],
  ['architecture', [npm, ['run', 'architecture']]],
  ['build', [npm, ['run', 'build']]],
  ['dependencies', [npm, ['audit', '--audit-level=high']]],
  ['secrets', [process.execPath, ['scripts/scan-secrets.mjs']]],
  ['f05-progress', [process.execPath, ['scripts/validate-f05-progress.mjs']]],
  ['preparation', [process.execPath, ['scripts/validate-preparation.mjs']]],
  ['delivery', [process.execPath, ['scripts/validate-delivery.mjs']]],
  ...(existsSync(resolve(repositoryRoot, 'scripts', 'validate-artifacts.mjs'))
    ? [['artifacts', [process.execPath, ['scripts/validate-artifacts.mjs']]]]
    : []),
];

try {
  for (const [name, [command, args]] of staticGates) {
    console.log(`\n==> gate:${name}`);
    await run(command, args);
  }

  console.log('\n==> smoke:runtime');
  try {
    await runUp();
    console.log('\n==> test:integration');
    await run(npm, ['run', 'test:integration']);
    console.log('\n==> setup:e2e-browser');
    await run(npm, ['exec', 'playwright', 'install', 'chromium']);
    console.log('\n==> e2e:critical');
    await run(npm, ['run', 'test:e2e']);
  } finally {
    console.log('\n==> teardown:runtime');
    await runDown();
  }

  console.log('\nTodos os gates do produto passaram.');
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Gate falhou sem diagnóstico estruturado.',
  );
  process.exitCode = 1;
}

function run(command, args) {
  const invocation =
    process.platform === 'win32' && command.endsWith('.cmd')
      ? {
          command: process.env['ComSpec'] ?? 'cmd.exe',
          args: ['/d', '/s', '/c', `${command} ${args.join(' ')}`],
        }
      : { command, args };

  return new Promise((resolveGate, reject) => {
    const child = spawn(invocation.command, invocation.args, {
      cwd: repositoryRoot,
      env: gateEnvironment,
      stdio: 'inherit',
      windowsHide: true,
    });

    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) resolveGate();
      else reject(new Error(`Gate falhou com código ${code}.`));
    });
  });
}
