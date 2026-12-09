import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'vitest';

const root = new URL('../../', import.meta.url);

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, root), 'utf8'));
}

test('root manifest exposes the shared quality gates', async () => {
  const manifest = await readJson('package.json');

  for (const script of ['lint', 'typecheck', 'build', 'test:unit', 'test:integration', 'test:e2e']) {
    assert.ok(manifest.scripts[script], `missing npm script ${script}`);
  }
});

test('shared strict configurations exist for both workspaces', async () => {
  for (const path of [
    'tsconfig.base.json',
    'eslint.config.mjs',
    'vitest.config.ts',
    'playwright.config.ts',
    'apps/backend/tsconfig.json',
    'apps/web/tsconfig.json',
  ]) {
    await access(new URL(path, root));
  }

  const tsconfig = await readJson('tsconfig.base.json');
  assert.equal(tsconfig.compilerOptions.strict, true);
});

test('test environment documents local foundation endpoints', async () => {
  const testEnvironment = await readFile(new URL('.env.test', root), 'utf8');
  const backendEnvironment = await readFile(
    new URL('apps/backend/.env.example', root),
    'utf8',
  );
  const compose = await readFile(new URL('docker-compose.yml', root), 'utf8');

  for (const key of [
    'WEB_BASE_URL',
    'BACKEND_BASE_URL',
    'DATABASE_URL',
    'GATEWAY_MODE',
    'PARTNER_API_KEY',
  ]) {
    assert.match(testEnvironment, new RegExp(`^${key}=`, 'm'));
  }
  assert.match(backendEnvironment, /^PARTNER_API_KEY=.{32,}$/m);
  assert.match(compose, /^      PARTNER_API_KEY: .{32,}$/m);
  assert.equal(process.env['WEB_BASE_URL'], 'http://127.0.0.1:3000');
  assert.equal(process.env['BACKEND_BASE_URL'], 'http://127.0.0.1:4000');
  assert.doesNotMatch(testEnvironment, /^GATEWAY_(?:SHORT|LONG)_DELAY_MS=/m);
});
