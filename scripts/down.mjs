import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve } from 'node:path';

const repositoryRoot = resolve(import.meta.dirname, '..');
const projectLabel = 'com.catraca.project=catraca-f01';
const ports = [3000, 4000, 5433];

export async function runDown() {
  const purge = process.argv.includes('--purge');
  await ensureDocker();
  const arguments_ = ['compose', 'down', '--remove-orphans'];
  if (purge) arguments_.push('--volumes');
  await run('docker', arguments_, { allowFailure: false });

  const remainingContainers = (
    await capture('docker', [
      'container',
      'ls',
      '--filter',
      `label=${projectLabel}`,
      '--format',
      '{{.ID}}',
    ])
  ).trim();
  if (remainingContainers) {
    throw new Error('Ainda existem containers ativos do projeto após o teardown.');
  }

  const occupiedPort = await waitForReleasedPorts();
  if (occupiedPort) {
    throw new Error(
      `A porta ${occupiedPort} continua respondendo após o teardown. Nenhum processo foi encerrado fora do projeto.`,
    );
  }

  console.log('Catraca encerrada; containers, rede e portas do projeto estão livres.');
  console.log(
    purge
      ? 'O volume catraca-f01-postgres e seu schema foram removidos para rollback total.'
      : 'O volume catraca-f01-postgres foi preservado para reinício idempotente.',
  );
}

async function ensureDocker() {
  const available = await run('docker', ['compose', 'version'], {
    quiet: true,
    allowFailure: true,
  });
  if (available !== 0) {
    throw new Error('Docker Compose não está disponível.');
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

async function waitForReleasedPorts(timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const availability = await Promise.all(ports.map(portAvailable));
    const occupiedIndex = availability.findIndex((available) => !available);
    if (occupiedIndex === -1) return null;

    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }

  const availability = await Promise.all(ports.map(portAvailable));
  const occupiedIndex = availability.findIndex((available) => !available);
  return occupiedIndex === -1 ? null : ports[occupiedIndex];
}

function capture(command, args) {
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
      else reject(new Error(stderr.trim() || `Comando falhou com código ${code}.`));
    });
  });
}

function run(command, args, options = {}) {
  const { quiet = false, allowFailure = false } = options;

  return new Promise((resolveCode, reject) => {
    const child = spawn(command, args, {
      cwd: repositoryRoot,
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
