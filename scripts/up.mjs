import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';

const repositoryRoot = resolve(import.meta.dirname, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const ports = [3000, 4000, 5433];
const localDatabaseUrl =
  'postgresql://catraca:catraca@127.0.0.1:5433/catraca?schema=public';

export async function runUp() {
  const databaseUrl = resolveLocalDatabaseUrl();
  await preflight();
  await ensureDependencies();
  await assertPortsAvailable();

  console.log('Construindo imagens da fundação...');
  await run('docker', ['compose', 'build', 'backend', 'web']);

  console.log('Iniciando PostgreSQL...');
  await run('docker', ['compose', 'up', '-d', 'postgres']);
  await waitFor('PostgreSQL', () =>
    commandSucceeds('docker', [
      'compose',
      'exec',
      '-T',
      'postgres',
      'pg_isready',
      '-U',
      'catraca',
      '-d',
      'catraca',
    ]),
  );

  const backendWasRunning = (
    await capture(
      'docker',
      ['compose', 'ps', '--status', 'running', '--services'],
    )
  )
    .split(/\r?\n/u)
    .includes('backend');

  console.log('Parando o backend antes do seed...');
  const databaseEnvironment = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    SEED_PASSWORD: process.env['SEED_PASSWORD'] ?? 'Catraca123!',
    RESET_F05_FIXTURES: 'true',
  };
  try {
    await run('docker', ['compose', 'stop', 'backend']);
    console.log('Aplicando migrações e seed...');
    await run(npm, ['run', 'prisma:generate', '--workspace', '@catraca/backend'], {
      env: databaseEnvironment,
    });
    await run(npm, ['run', 'prisma:migrate:deploy', '--workspace', '@catraca/backend'], {
      env: databaseEnvironment,
    });
    await run(npm, ['run', 'prisma:seed', '--workspace', '@catraca/backend'], {
      env: databaseEnvironment,
    });
  } catch (error) {
    if (backendWasRunning) {
      console.log('Restaurando o backend após falha de preparação...');
      try {
        await run('docker', ['compose', 'start', 'backend']);
      } catch (restorationError) {
        throw new AggregateError(
          [error, restorationError],
          'Falha ao preparar o banco e restaurar o backend.',
        );
      }
    }
    throw error;
  }

  console.log('Iniciando backend...');
  await run('docker', ['compose', 'up', '-d', 'backend']);
  await waitFor('backend', () =>
    httpHealthy('http://127.0.0.1:4000/health'),
  );

  console.log('Iniciando web...');
  await run('docker', ['compose', 'up', '-d', 'web']);
  await waitFor('web', () => httpHealthy('http://127.0.0.1:3000'));

  console.log('Catraca pronta: http://127.0.0.1:3000');
  console.log('API pronta: http://127.0.0.1:4000/health');
}

async function preflight() {
  for (const [name, command, args] of [
    ['Git', 'git', ['--version']],
    ['Docker', 'docker', ['version']],
    ['Docker Compose', 'docker', ['compose', 'version']],
  ]) {
    const available = await commandSucceeds(command, args, true);
    if (!available) {
      throw new Error(`${name} não está disponível. Instale-o antes de executar npm run up.`);
    }
  }
}

async function ensureDependencies() {
  const prismaBinary = resolve(repositoryRoot, 'node_modules', '.bin', 'prisma');
  const prismaWindowsBinary = `${prismaBinary}.cmd`;
  if (existsSync(prismaBinary) || existsSync(prismaWindowsBinary)) return;

  console.log('Instalando dependências reproduzíveis...');
  await run(npm, ['ci']);
}

async function assertPortsAvailable() {
  const projectContainers = (
    await capture('docker', ['compose', 'ps', '-q'], true)
  ).trim();
  if (projectContainers) return;

  for (const port of ports) {
    if (!(await portAvailable(port))) {
      throw new Error(
        `A porta ${port} está ocupada por outro processo. Libere-a antes de executar npm run up.`,
      );
    }
  }
}

function portAvailable(port) {
  return new Promise((resolveAvailable) => {
    const server = createServer();
    server.once('error', () => resolveAvailable(false));
    server.listen(port, '127.0.0.1', () => {
      server.close(() => resolveAvailable(true));
    });
  });
}

function resolveLocalDatabaseUrl() {
  const configuredUrl = process.env['DATABASE_URL'];
  if (configuredUrl && configuredUrl !== localDatabaseUrl) {
    throw new Error(
      'DATABASE_URL externo não é compatível com o PostgreSQL local do harness. Remova a variável ou use a URL documentada.',
    );
  }
  return localDatabaseUrl;
}

async function waitFor(name, check, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await wait(1_000);
  }

  await run('docker', ['compose', 'logs', '--no-color', '--tail', '200'], {
    allowFailure: true,
  });
  throw new Error(`${name} não atingiu a prontidão em ${timeoutMs / 1000}s.`);
}

async function httpHealthy(url) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function commandSucceeds(command, args, quiet = false) {
  return run(command, args, { quiet, allowFailure: true }).then(
    (code) => code === 0,
  );
}

function capture(command, args, quiet = false) {
  return new Promise((resolveOutput, reject) => {
    const child = spawn(command, args, {
      cwd: repositoryRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) resolveOutput(stdout);
      else if (quiet) resolveOutput('');
      else reject(new Error(stderr.trim() || `Comando falhou com código ${code}.`));
    });
  });
}

function run(command, args, options = {}) {
  const {
    cwd = repositoryRoot,
    env = process.env,
    quiet = false,
    allowFailure = false,
  } = typeof options === 'boolean' ? { quiet: options } : options;

  return new Promise((resolveCode, reject) => {
    const invocation =
      process.platform === 'win32' && command.endsWith('.cmd')
        ? {
            command: process.env['ComSpec'] ?? 'cmd.exe',
            args: ['/d', '/s', '/c', `${command} ${args.join(' ')}`],
          }
        : { command, args };
    const child = spawn(invocation.command, invocation.args, {
      cwd,
      env,
      stdio: quiet ? 'ignore' : 'inherit',
      windowsHide: true,
    });

    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0 || allowFailure) resolveCode(code ?? 1);
      else reject(new Error(`Comando falhou (${command} ${args.join(' ')}).`));
    });
  });
}

function wait(milliseconds) {
  return new Promise((resolveWait) => setTimeout(resolveWait, milliseconds));
}
