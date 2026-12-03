import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const featureIds = Array.from(
  { length: 8 },
  (_, index) => `F${String(index + 1).padStart(2, '0')}`,
);
const ignoredCoverageIds = new Set(['CREATED_AT', 'UPDATED_AT', 'PRD', 'ID']);

await validateFixture();
await validateTriplesAndCoverage();
await validateStateAndReports();

console.log('Artefatos F01: triples, cobertura, estado e relatórios consistentes.');

async function validateFixture() {
  const fixture = JSON.parse(
    await readFile(
      resolve(root, 'tests/fixtures/foundation/artifact-report.json'),
      'utf8',
    ),
  );
  const featureIdsInFixture = Object.keys(fixture.features);

  if (featureIdsInFixture.length !== featureIds.length) {
    throw new Error('A fixture de artefatos deve representar as oito features.');
  }

  for (const featureId of featureIds) {
    const entry = fixture.features[featureId];
    if (!entry) throw new Error(`A fixture de artefatos não contém ${featureId}.`);
    if (entry.implementationContext === entry.evaluationContext) {
      throw new Error(`${featureId} não separa contexto de implementação e avaliação.`);
    }
    if (!entry.itemIds?.length) {
      throw new Error(`${featureId} não possui itens/evidência na fixture.`);
    }
  }

  for (const field of ['date', 'commit', 'tool', 'model', 'verdict', 'evidence']) {
    if (!fixture.reportShape[field]) {
      throw new Error(`A fixture de relatório não contém ${field}.`);
    }
  }
  if (fixture.reportShape.verdict !== 'approved') {
    throw new Error('A fixture de relatório mais recente deve estar aprovada.');
  }
}

async function validateTriplesAndCoverage() {
  const docsEntries = await readdir(resolve(root, 'docs'), { withFileTypes: true });
  const featureFolders = docsEntries
    .filter((entry) => entry.isDirectory() && /^F\d+-/.test(entry.name))
    .map((entry) => entry.name);
  const coveredCriteria = new Set();

  for (const featureId of featureIds) {
    const matches = featureFolders.filter((folder) =>
      folder.startsWith(`${featureId}-`),
    );
    if (matches.length !== 1) {
      throw new Error(`${featureId} deve possuir exatamente uma pasta de artefatos.`);
    }

    const folder = resolve(root, 'docs', matches[0]);
    const [contract, spec, plan] = await Promise.all([
      readFile(resolve(folder, 'contract.md'), 'utf8'),
      readFile(resolve(folder, 'spec.md'), 'utf8'),
      readFile(resolve(folder, 'plan.md'), 'utf8'),
    ]);
    if (!contract || !spec || !plan) {
      throw new Error(`Triple incompleta em ${matches[0]}.`);
    }

    const declaredItems = new Set(
      [...contract.matchAll(/#### `([A-Z][A-Z0-9-]+)`/g)].map(
        (match) => match[1],
      ),
    );
    const manifest = contract
      .split('## Coverage Manifest')[1]
      ?.split(/\n## /)[0];
    if (!manifest) {
      throw new Error(`${featureId} não possui Coverage Manifest.`);
    }

    const referencedItems = [
      ...manifest.matchAll(/\b[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+\b/g),
    ]
      .map((match) => match[0])
      .filter((item) => !ignoredCoverageIds.has(item));
    if (referencedItems.length === 0) {
      throw new Error(`${featureId} possui Coverage Manifest vazio.`);
    }

    for (const itemId of referencedItems) {
      if (!declaredItems.has(itemId)) {
        throw new Error(`${featureId} referencia item desconhecido ${itemId}.`);
      }
    }

    for (const line of manifest.split(/\r?\n/)) {
      if (!line.startsWith('|') || line.startsWith('|---')) continue;
      const criterion = line.split('|')[1]?.trim();
      if (criterion && criterion !== 'PRD Acceptance Criterion') {
        coveredCriteria.add(criterion);
      }
    }
  }

  const prd = await readFile(resolve(root, 'docs/PRD.md'), 'utf8');
  const acceptanceSection = prd.split('## 9. Critérios de aceite')[1];
  if (!acceptanceSection) throw new Error('PRD sem critérios de aceite.');
  const criteria = [...acceptanceSection.matchAll(/^- \[ \] (.+)$/gm)].map(
    (match) => match[1],
  );
  for (const criterion of criteria) {
    if (!coveredCriteria.has(criterion)) {
      throw new Error(`Critério do PRD sem cobertura de contrato: ${criterion}`);
    }
  }
}

async function validateStateAndReports() {
  const state = JSON.parse(
    await readFile(resolve(root, 'docs/prd_progress.json'), 'utf8'),
  );
  const stateFeatureIds = Object.keys(state.features ?? {});
  if (
    stateFeatureIds.length !== featureIds.length ||
    featureIds.some((featureId) => !state.features[featureId])
  ) {
    throw new Error('O estado deve listar exatamente as oito features.');
  }

  for (const featureId of featureIds) {
    const feature = state.features[featureId];
    if (!Array.isArray(feature.dependencies)) {
      throw new Error(`${featureId} não declara dependências no estado.`);
    }
    if (
      ['done', 'implemented'].includes(feature.status) &&
      (feature.report_path === null || feature.report_path === undefined)
    ) {
      throw new Error(`${featureId} está ${feature.status} sem relatório canônico.`);
    }
    if (feature.report_path !== null && feature.report_path !== undefined) {
      await readFile(resolve(root, feature.report_path));
    }
  }

  let reportPaths = [];
  try {
    reportPaths = execFileSync(
      'git',
      ['ls-files', 'docs/eval-reports/*.json'],
      { cwd: root, encoding: 'utf8' },
    )
      .split(/\r?\n/)
      .filter(Boolean);
  } catch {
    reportPaths = [];
  }

  for (const path of reportPaths) {
    JSON.parse(await readFile(resolve(root, path), 'utf8'));
    const commits = execFileSync(
      'git',
      ['log', '--follow', '--format=%H', '--', path],
      { cwd: root, encoding: 'utf8' },
    )
      .split(/\r?\n/)
      .filter(Boolean);
    if (commits.length !== 1) {
      throw new Error(`Relatório alterado após criação: ${path}.`);
    }
  }
}
