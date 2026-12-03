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
    if (!Array.isArray(entry.evaluations) || entry.evaluations.length < 2) {
      throw new Error(`${featureId} deve possuir histórico com avaliações antigas e recentes.`);
    }

    for (const evaluation of entry.evaluations) {
      for (const field of [
        'date',
        'commit',
        'tool',
        'model',
        'verdict',
        'evidence',
        'items',
      ]) {
        if (!evaluation[field]) {
          throw new Error(`${featureId} possui relatório sem ${field}.`);
        }
      }
      parseCanonicalIsoTimestamp(
        evaluation.date,
        `${featureId} possui data de avaliação inválida`,
      );
    }

    const latest = [...entry.evaluations].sort(
      (left, right) =>
        parseCanonicalIsoTimestamp(right.date) -
        parseCanonicalIsoTimestamp(left.date),
    )[0];
    if (latest.verdict !== 'approved') {
      throw new Error(`${featureId} possui relatório mais recente reprovado.`);
    }
    if (!Array.isArray(latest.items)) {
      throw new Error(`${featureId} possui relatório recente sem itens.`);
    }
    for (const item of latest.items) {
      if (!item.id || item.verdict !== 'PASS') {
        throw new Error(
          `${featureId} possui item reprovado ou incompleto: ${item.id ?? 'sem ID'}.`,
        );
      }
    }
    for (const itemId of entry.itemIds) {
      const item = latest.items.find((candidate) => candidate.id === itemId);
      if (!item || item.verdict !== 'PASS') {
        throw new Error(
          `${featureId} possui avaliação recente incompleta ou reprovada em ${itemId}.`,
        );
      }
    }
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

    for (const line of manifest.split(/\r?\n/)) {
      if (!line.startsWith('|') || line.startsWith('|---')) continue;
      const [, criterionCell, itemsCell] = line.split('|');
      const criterion = criterionCell?.trim();
      if (!criterion || criterion === 'PRD Acceptance Criterion') continue;

      const itemIds = [
        ...(itemsCell ?? '').matchAll(/\b[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+\b/g),
      ]
        .map((match) => match[0])
        .filter((item) => !ignoredCoverageIds.has(item));
      if (itemIds.length === 0) {
        throw new Error(
          `${featureId} não atribui item ao critério: ${criterion}`,
        );
      }
      for (const itemId of itemIds) {
        if (!declaredItems.has(itemId)) {
          throw new Error(`${featureId} referencia item desconhecido ${itemId}.`);
        }
      }
      coveredCriteria.add(criterion);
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

  const trackedReports = execFileSync('git', ['ls-files', '-z'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\0')
    .filter((path) =>
      /(?:^|\/)(?:eval-report|manual-review)-[^/]+\.(?:md|json)$/.test(path),
    );
  const reportsByFeature = groupReportsByFeature(trackedReports);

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

    const reports = reportsByFeature.get(featureId) ?? [];
    if (reports.length > 0) {
      const newest = [...reports].sort((left, right) => {
        return parseReportTimestamp(right) - parseReportTimestamp(left);
      })[0];
      if (feature.report_path !== newest) {
        throw new Error(
          `${featureId} aponta para relatório desatualizado: esperado ${newest}.`,
        );
      }
      if (feature.status === 'done') {
        const report = await readFile(resolve(root, newest), 'utf8');
        validateEvaluatorHasNoFailures(featureId, report);
        const evaluatorApproved = /^\*\*Status:\*\* `clean`$/m.test(report);
        const hasManualItems = /^\*\*Verdict:\*\* MANUAL\b/m.test(report);
        if (!evaluatorApproved || hasManualItems) {
          await validateManualCloseout(
            featureId,
            feature,
            report,
            trackedReports,
          );
        }
      }
    }
  }

  for (const path of trackedReports) {
    const report = await readFile(resolve(root, path), 'utf8');
    if (path.endsWith('.json')) JSON.parse(report);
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

async function validateManualCloseout(
  featureId,
  feature,
  evaluatorReport,
  trackedReports,
) {
  validateEvaluatorHasNoFailures(featureId, evaluatorReport);
  if (
    !feature.manual_review_path ||
    feature.manual_review_status !== 'approved_with_waiver'
  ) {
    throw new Error(`${featureId} está done sem fechamento manual auditável.`);
  }
  if (!trackedReports.includes(feature.manual_review_path)) {
    throw new Error(
      `${featureId} aponta para fechamento manual não rastreado pelo Git.`,
    );
  }
  const expectedPrefix = `docs/${featureId}-`;
  if (!feature.manual_review_path.startsWith(expectedPrefix)) {
    throw new Error(
      `${featureId} aponta para fechamento manual de outra feature.`,
    );
  }

  const manualReview = await readFile(
    resolve(root, feature.manual_review_path),
    'utf8',
  );
  if (!/^\*\*Status:\*\* `approved_with_waiver`$/m.test(manualReview)) {
    throw new Error(`${featureId} possui fechamento manual não aprovado.`);
  }
  for (const itemId of ['MANUAL-REPOSITORY-01', 'MANUAL-REPOSITORY-02']) {
    if (!new RegExp(`^### \`${itemId}\` — PASS$`, 'm').test(manualReview)) {
      throw new Error(`${featureId} não possui fechamento manual para ${itemId}.`);
    }
  }
  const waveHeading = manualReview.match(
    /^### `MANUAL-WAVE-01` — (PASS|WAIVED)$/m,
  );
  if (!waveHeading) {
    throw new Error(`${featureId} não possui fechamento manual para MANUAL-WAVE-01.`);
  }
  if (waveHeading[1] === 'WAIVED') {
    if (
      !/^\*\*Formal result:\*\* FAIL\./m.test(manualReview) ||
      !/^\*\*Human override:\*\*/m.test(manualReview) ||
      !/PR #1:/.test(manualReview) ||
      !/PR #2:/.test(manualReview)
    ) {
      throw new Error(
        `${featureId} possui waiver da wave sem falha formal e evidência cronológica.`,
      );
    }
  }
}

function validateEvaluatorHasNoFailures(featureId, evaluatorReport) {
  if (/^\*\*Verdict:\*\* (?:FAIL|BLOCKED)\b/m.test(evaluatorReport)) {
    throw new Error(
      `${featureId} está done apesar de item FAIL/BLOCKED no relatório do evaluator.`,
    );
  }
  if (/^\*\*Items:\*\*.*\b[1-9]\d* FAIL\b/m.test(evaluatorReport)) {
    throw new Error(
      `${featureId} está done apesar de contagem FAIL no relatório do evaluator.`,
    );
  }
  if (/^\*\*Items:\*\*.*\b[1-9]\d* BLOCKED\b/m.test(evaluatorReport)) {
    throw new Error(
      `${featureId} está done apesar de contagem BLOCKED no relatório do evaluator.`,
    );
  }
}

function groupReportsByFeature(paths) {
  const grouped = new Map();
  for (const path of paths) {
    const match = path.match(/^docs\/(F\d{2})-[^/]+\/eval-report-/);
    if (!match) continue;
    const reports = grouped.get(match[1]) ?? [];
    reports.push(path);
    grouped.set(match[1], reports);
  }
  return grouped;
}

function parseReportTimestamp(path) {
  const match = path.match(
    /eval-report-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z\.(?:md|json)$/,
  );
  if (!match) throw new Error(`Nome de relatório inválido: ${path}.`);

  return parseCanonicalIsoTimestamp(
    `${match[1]}T${match[2]}:${match[3]}:${match[4]}Z`,
    `Timestamp inválido no relatório ${path}`,
  );
}

function parseCanonicalIsoTimestamp(value, errorPrefix = 'Timestamp inválido') {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/,
  );
  if (!match) throw new Error(`${errorPrefix}: ${value}.`);

  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw new Error(`${errorPrefix}: ${value}.`);
  }

  const roundTrip = new Date(timestamp).toISOString().replace('.000Z', 'Z');
  if (roundTrip !== value) {
    throw new Error(`${errorPrefix}: ${value}.`);
  }
  return timestamp;
}
