import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'vitest';

const repositoryRoot = process.cwd();
const backendRoot = join(repositoryRoot, 'apps', 'backend');
const dependencyCruiser = join(
  repositoryRoot,
  'node_modules',
  'dependency-cruiser',
  'bin',
  'dependency-cruiser.mjs',
);
const madge = join(repositoryRoot, 'node_modules', 'madge', 'bin', 'cli.js');
const knip = join(repositoryRoot, 'node_modules', 'knip', 'bin', 'knip.js');
const eslint = join(repositoryRoot, 'node_modules', 'eslint', 'bin', 'eslint.js');

async function createFixture() {
  const root = await mkdtemp(join(backendRoot, '.architecture-fixture-'));
  await writeFile(
    join(root, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { module: 'NodeNext', moduleResolution: 'NodeNext' } }),
  );
  return root;
}

function runTool(script, args, cwd) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: 'utf8',
  });
}

test('dependency gate rejects framework imports from domain', async () => {
  const fixtureRoot = await createFixture();

  try {
    await mkdir(join(fixtureRoot, 'src', 'domain'), { recursive: true });
    await mkdir(join(fixtureRoot, 'node_modules', 'fastify'), { recursive: true });
    await writeFile(
      join(fixtureRoot, 'node_modules', 'fastify', 'package.json'),
      JSON.stringify({ name: 'fastify', version: '0.0.0', main: 'index.js' }),
    );
    await writeFile(join(fixtureRoot, 'node_modules', 'fastify', 'index.js'), 'module.exports = {};\n');
    await writeFile(
      join(fixtureRoot, 'src', 'domain', 'unsafe.ts'),
      "import fastify from 'fastify';\nexport const server = fastify;\n",
    );

    const result = runTool(
      dependencyCruiser,
      ['src', '--config', join(backendRoot, '.dependency-cruiser.cjs')],
      fixtureRoot,
    );

    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /domain-no-external-io/);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test('lint gate rejects aliased process access in inner layers', () => {
  const result = spawnSync(
    process.execPath,
    [
      eslint,
      '--stdin',
      '--stdin-filename',
      'apps/backend/src/domain/process-alias.ts',
    ],
    {
      cwd: repositoryRoot,
      encoding: 'utf8',
      input: 'const runtime = process;\nexport const environment = runtime.env;\n',
    },
  );

  assert.notEqual(result.status, 0);
  assert.match(`${result.stdout}\n${result.stderr}`, /centralized in config\/env\.ts/);
});

test('lint gate rejects direct process calls in inner layers', () => {
  const result = spawnSync(
    process.execPath,
    [
      eslint,
      '--stdin',
      '--stdin-filename',
      'apps/backend/src/domain/process-call.ts',
    ],
    {
      cwd: repositoryRoot,
      encoding: 'utf8',
      input: 'export const currentDirectory = process.cwd();\n',
    },
  );

  assert.notEqual(result.status, 0);
  assert.match(`${result.stdout}\n${result.stderr}`, /centralized in config\/env\.ts/);
});

test('lint gate rejects global and argument process escapes', () => {
  const cases = [
    'export const runtime = globalThis.process;',
    "export const runtime = globalThis['process'];",
    "export const runtime = globalThis['pro' + 'cess'];",
    'export const runtime = globalThis[`process`];',
    "export const runtime = globalThis[`pro${''}cess`];",
    'const { process: runtime } = globalThis;\nexport { runtime };',
    'const { [`process`]: runtime } = globalThis;\nexport { runtime };',
    'let runtime: unknown;\n({ process: runtime } = globalThis);\nexport { runtime };',
    'const globals = globalThis;\nexport const runtime = globals.process;',
    'const { ...globals } = globalThis;\nexport const runtime = globals.process;',
    'const globals = globalThis;\nexport const runtime = Reflect.get(globals, "process");',
    'const holder = {};\nholder.global = globalThis;\nexport const runtime = holder.global.process;',
    'export const getGlobal = () => globalThis;',
    'export const getProcess = () => process;',
    'export const runtime = Reflect.get(globalThis, "process");',
    'declare const key: string;\nexport const runtime = Reflect.get(globalThis, key);',
    'declare function consume(...values: unknown[]): unknown;\nexport const passed = consume(1, 2, 3, process);',
    'export const values = [process];',
    'export const value = { process };',
  ];

  for (const input of cases) {
    const result = spawnSync(
      process.execPath,
      [
        eslint,
        '--stdin',
        '--stdin-filename',
        'apps/backend/src/domain/process-escape.ts',
      ],
      { cwd: repositoryRoot, encoding: 'utf8', input },
    );

    assert.notEqual(result.status, 0, input);
    assert.match(`${result.stdout}\n${result.stderr}`, /centralized in config\/env\.ts/);
  }
}, 40_000);

test('lint gate allows unrelated global access and local global names', () => {
  const cases = [
    'export const random = globalThis.crypto.randomUUID();',
    'const global = { value: 42 };\nexport const value = global.value;',
    'const globals = globalThis;\nexport const random = globals.crypto.randomUUID();',
    'const globals = globalThis;\nexport const random = globals.crypto.randomUUID();\nfunction read(globals: { process: string }) { return globals.process; }\nexport { read };',
    'export const crypto = Reflect.get(globalThis, "crypto");',
    'const globals = globalThis;\nexport const crypto = Reflect.get(globals, "crypto");',
  ];

  for (const input of cases) {
    const result = spawnSync(
      process.execPath,
      [
        eslint,
        '--stdin',
        '--stdin-filename',
        'apps/backend/src/domain/global-safe.ts',
      ],
      { cwd: repositoryRoot, encoding: 'utf8', input },
    );

    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
}, 15_000);

test('cycle gate rejects a circular TypeScript dependency', async () => {
  const fixtureRoot = await createFixture();

  try {
    await mkdir(join(fixtureRoot, 'src'), { recursive: true });
    await writeFile(join(fixtureRoot, 'src', 'first.ts'), "import './second.js';\n");
    await writeFile(join(fixtureRoot, 'src', 'second.ts'), "import './first.js';\n");

    const result = runTool(madge, ['--circular', '--extensions', 'ts', 'src'], fixtureRoot);

    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /circular dependenc/i);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test('exports gate rejects orphan source files', async () => {
  const fixtureRoot = await createFixture();

  try {
    await mkdir(join(fixtureRoot, 'src'), { recursive: true });
    await writeFile(
      join(fixtureRoot, 'package.json'),
      JSON.stringify({ name: 'architecture-knip-fixture', private: true, type: 'module' }),
    );
    await writeFile(join(fixtureRoot, 'src', 'entry.ts'), 'export const used = true;\n');
    await writeFile(join(fixtureRoot, 'src', 'orphan.ts'), 'export const unused = true;\n');
    await writeFile(
      join(fixtureRoot, 'knip.json'),
      JSON.stringify({
        entry: ['src/entry.ts'],
        project: ['src/**/*.ts'],
      }),
    );

    const result = runTool(
      knip,
      ['--config', 'knip.json', '--include', 'files', '--no-config-hints'],
      fixtureRoot,
    );

    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /orphan\.ts/);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
