import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'vitest';

const root = new URL('../../', import.meta.url);

test('root manifest exposes one architecture gate', async () => {
  const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));

  assert.equal(manifest.scripts.architecture, 'npm run architecture --workspace @catraca/backend');
});

test('architecture tools have actionable repository configuration', async () => {
  for (const path of [
    'apps/backend/.dependency-cruiser.cjs',
    'apps/backend/knip.json',
    'scripts/check-architecture.ts',
  ]) {
    await access(new URL(path, root));
  }

  const dependencyConfig = await readFile(
    new URL('apps/backend/.dependency-cruiser.cjs', root),
    'utf8',
  );
  assert.match(dependencyConfig, /domain-no-outer-layers/);
  assert.match(dependencyConfig, /usecase-no-infra/);
});

test('architecture fitness function rejects violations with named diagnostics', async () => {
  const fixtureRoot = await mkdtemp(join(tmpdir(), 'catraca-architecture-'));

  try {
    const sharedDirectory = join(fixtureRoot, 'src', 'domain', '_shared');
    await mkdir(sharedDirectory, { recursive: true });
    await writeFile(join(sharedDirectory, 'not-allowed.ts'), 'export const invalid = true;\n');

    const result = spawnSync(
      process.execPath,
      [join(process.cwd(), 'scripts', 'check-architecture.ts')],
      { cwd: fixtureRoot, encoding: 'utf8' },
    );

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /shared-whitelist/);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test('architecture fitness function accepts F01 infrastructure names', async () => {
  const fixtureRoot = await mkdtemp(join(tmpdir(), 'catraca-architecture-names-'));

  try {
    const files = [
      'src/infra/repository/foundation/job.prisma.repository.ts',
      'src/infra/gateway/prisma-database-health.gateway.ts',
      'src/infra/gateway/simulated-payment.gateway.ts',
    ];

    for (const file of files) {
      const target = join(fixtureRoot, ...file.split('/'));
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, 'export class Fixture {}\n');
    }

    const result = spawnSync(
      process.execPath,
      [join(process.cwd(), 'scripts', 'check-architecture.ts')],
      { cwd: fixtureRoot, encoding: 'utf8' },
    );

    assert.equal(result.status, 0, result.stderr);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
