import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const manifestPath = resolve(
  root,
  'tests/fixtures/foundation/preparation-manifest.json',
);
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const requiredConsumers = ['F02', 'F03', 'F04', 'F06'];
const evidencePaths = [
  'apps/backend/prisma/migrations/20261203125200_foundation/migration.sql',
  'apps/backend/prisma/seed.ts',
  'apps/backend/src/infra/repository/foundation/job.prisma-repository.ts',
  'apps/backend/src/infra/gateway/simulated-payment.gateway.ts',
  'apps/backend/src/infra/http/index.ts',
  'apps/backend/src/config/env.ts',
  'apps/backend/src/usecase/health/get-health.usecase.ts',
];

for (const consumer of requiredConsumers) {
  if (!Array.isArray(manifest[consumer]) || manifest[consumer].length === 0) {
    throw new Error(`A preparação de ${consumer} não está declarada.`);
  }
}

for (const path of evidencePaths) {
  await readFile(resolve(root, path));
}

console.log('Preparação F02/F03/F04/F06: capacidades e evidências presentes.');
