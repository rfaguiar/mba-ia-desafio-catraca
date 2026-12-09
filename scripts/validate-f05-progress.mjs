import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);

const [progressPath = 'docs/prd_progress.json', diaryPath =
  'docs/F05-experiencia-do-participante/implementation-progress.md'] =
  process.argv.slice(2);

const { stdout: currentBranch } = await execute('git', [
  'branch',
  '--show-current',
]);
const sourceBranch = process.env['GITHUB_HEAD_REF'] ?? currentBranch.trim();
if (!/^(?:feature|fix)\/F05-/iu.test(sourceBranch)) {
  console.log(`F05 progress gate skipped for branch ${sourceBranch || 'detached'}`);
  process.exit(0);
}

const [progressSource, diary] = await Promise.all([
  readFile(resolve(progressPath), 'utf8'),
  readFile(resolve(diaryPath), 'utf8'),
]);
const progress = JSON.parse(progressSource).features?.F05;

if (!progress) throw new Error('F05 progress entry is missing');
if (!['implementing', 'implemented', 'done'].includes(progress.status)) {
  throw new Error(`F05 progress is not active, received ${progress.status}`);
}
if (
  !progress.started_at ||
  !progress.updated_at ||
  Date.parse(progress.updated_at) <= Date.parse(progress.started_at)
) {
  throw new Error('F05 progress timestamps are not auditable');
}
const completedStepNumbers = [...diary.matchAll(
  /^\|\s*(\d+)\s*\|[^|]+\|\s*concluído\s*\|/gmu,
)].map((match) => Number(match[1]));
const latestCompletedStep = Math.max(4, ...completedStepNumbers);
for (let step = 1; step <= latestCompletedStep; step += 1) {
  if (
    !new RegExp(
      `\\|\\s*${step}\\s*\\|[^|]+\\|\\s*concluído\\s*\\|`,
      'u',
    ).test(diary)
  ) {
    throw new Error(`F05 implementation diary is missing step ${step} completion`);
  }
}
if (
  /(?:correção|commit)[^|]*(?:pendente|atual|deste slice|desta cadeia)/isu.test(
    diary,
  )
) {
  throw new Error('audit placeholder remains in F05 diary');
}

if (progress.status === 'done') {
  if (!progress.report_path) {
    throw new Error('F05 done progress requires an evaluator report');
  }
  const evidenceRoot = resolve(
    'docs/F05-experiencia-do-participante',
  );
  const discoveredEvidence = (await readdir(evidenceRoot, {
    recursive: true,
  }))
    .map((artifactPath) => artifactPath.replaceAll('\\', '/'))
    .filter(
      (artifactPath) =>
        /^eval-report-[^/]+\.md$/u.test(artifactPath) ||
        /^eval-screenshots-[^/]+\/.+\.(?:png|jpg|jpeg|webp)$/u.test(
          artifactPath,
        ),
    )
    .map(
      (artifactPath) =>
        `docs/F05-experiencia-do-participante/${artifactPath}`,
    )
    .sort();
  const discoveredReports = discoveredEvidence.filter(
    (artifactPath) => /\/eval-report-[^/]+\.md$/u.test(artifactPath),
  );
  if (discoveredReports.length < 3) {
    throw new Error('F05 evidence lacks the evaluation history');
  }
  const reportTimestamp = (artifactPath) => {
    const match = artifactPath.match(
      /\/eval-report-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z)\.md$/u,
    );
    if (!match) {
      throw new Error(`F05 evaluator report name is malformed: ${artifactPath}`);
    }
    const isoTimestamp = match[1].replace(
      /T(\d{2})-(\d{2})-(\d{2})Z$/u,
      'T$1:$2:$3Z',
    );
    const timestamp = Date.parse(isoTimestamp);
    if (
      !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().replace('.000', '') !== isoTimestamp
    ) {
      throw new Error(`F05 evaluator report time is invalid: ${artifactPath}`);
    }
    return timestamp;
  };
  const canonicalReport = discoveredReports.toSorted(
    (left, right) => reportTimestamp(left) - reportTimestamp(right),
  ).at(-1);
  if (progress.report_path.replaceAll('\\', '/') !== canonicalReport) {
    throw new Error('F05 progress report_path is not the newest report');
  }
  const confinedArtifact = (artifactPath) => {
    const absolutePath = resolve(artifactPath);
    const relativePath = relative(evidenceRoot, absolutePath);
    if (
      relativePath === '' ||
      relativePath.startsWith('..') ||
      isAbsolute(relativePath)
    ) {
      throw new Error(`F05 evidence path escapes feature scope: ${artifactPath}`);
    }
    return absolutePath;
  };
  const reportPath = confinedArtifact(progress.report_path);
  const report = await readFile(reportPath, 'utf8');
  if (!/\*\*Status:\*\*\s+`clean`/u.test(report)) {
    throw new Error('F05 canonical evaluator report is not clean');
  }
  if (
    !/\*\*Items:\*\*\s+`28`\s+PASS\s+·\s+`0`\s+FAIL\s+·\s+`0`\s+BLOCKED/u.test(
      report,
    )
  ) {
    throw new Error('F05 canonical evaluator report item totals are incomplete');
  }
  if (
    !/\*\*ACs:\*\*\s+`8`\s+✓ verified\s+·\s+`0`\s+✗ failed\s+·\s+`0`\s+⊘ undetermined/u.test(
      report,
    )
  ) {
    throw new Error('F05 canonical evaluator report AC totals are incomplete');
  }
  const screenshotReferences = [
    ...new Set(
      [...report.matchAll(
        /\b(eval-screenshots-[A-Za-z0-9._/-]+\.(?:png|jpg|jpeg|webp))\b/giu,
      )].map((match) =>
        relative(
          process.cwd(),
          resolve(dirname(reportPath), match[1]),
        ).replaceAll('\\', '/'),
      ),
    ),
  ];
  if (screenshotReferences.length === 0) {
    throw new Error('F05 canonical report has no screenshot references');
  }

  const checksumManifestPath =
    'docs/F05-experiencia-do-participante/phase-05-step-20-sha256.txt';
  const checksumManifest = await readFile(
    resolve(checksumManifestPath),
    'utf8',
  );
  const manifestPaths = new Set();
  for (const line of checksumManifest.trim().split(/\r?\n/u)) {
    const match = line.match(/^([0-9a-f]{64})\s{2}(.+)$/u);
    if (!match) {
      throw new Error(`F05 evidence checksum manifest is malformed: ${line}`);
    }
    const [, expectedHash, artifactPath] = match;
    if (manifestPaths.has(artifactPath)) {
      throw new Error(`F05 evidence checksum duplicated: ${artifactPath}`);
    }
    manifestPaths.add(artifactPath);
    const absolutePath = confinedArtifact(artifactPath);
    const artifact = await readFile(absolutePath);
    const normalizedArtifact = artifactPath.endsWith('.md')
      ? Buffer.from(
          artifact.toString('latin1').replaceAll('\r\n', '\n'),
          'latin1',
        )
      : artifact;
    const actualHash = createHash('sha256')
      .update(normalizedArtifact)
      .digest('hex');
    if (actualHash !== expectedHash) {
      throw new Error(`F05 evidence checksum mismatch: ${artifactPath}`);
    }
  }
  const reportPaths = [...manifestPaths].filter(
    (artifactPath) => /\/eval-report-[^/]+\.md$/u.test(artifactPath),
  );
  if (reportPaths.length < 3) {
    throw new Error('F05 evidence manifest lacks the evaluation history');
  }
  for (const artifactPath of discoveredEvidence) {
    if (!manifestPaths.has(artifactPath)) {
      throw new Error(`F05 evidence manifest omits: ${artifactPath}`);
    }
  }
  if (
    [...manifestPaths].some(
      (artifactPath) => !discoveredEvidence.includes(artifactPath),
    )
  ) {
    throw new Error('F05 evidence manifest contains an undiscovered artifact');
  }
  const canonicalRun = canonicalReport
    .match(/eval-report-(.+)\.md$/u)?.[1];
  const canonicalScreenshots = discoveredEvidence.filter(
    (artifactPath) =>
      artifactPath.includes(`/eval-screenshots-${canonicalRun}/`),
  );
  if (
    canonicalScreenshots.length !== screenshotReferences.length ||
    canonicalScreenshots.some(
      (artifactPath) => !screenshotReferences.includes(artifactPath),
    )
  ) {
    throw new Error(
      'F05 canonical report does not reference its complete screenshot set',
    );
  }
  for (const expectedPath of [
    progress.report_path,
    ...screenshotReferences,
  ]) {
    if (!manifestPaths.has(expectedPath)) {
      throw new Error(`F05 evidence manifest omits: ${expectedPath}`);
    }
  }
  await Promise.all(
    screenshotReferences.map((screenshotPath) =>
      readFile(resolve(screenshotPath)),
    ),
  );
}

const commitHashes = diary
  .split(/\r?\n/u)
  .filter((line) => /^\|\s*\d+\s*\|/u.test(line))
  .flatMap((line) => {
    const commitColumn = line.split('|')[4] ?? '';
    const hashes = [
      ...commitColumn.matchAll(/`([0-9a-f]{7,40})`/giu),
    ].map((match) => match[1]);
    if (hashes.length === 0) {
      throw new Error('F05 diary step has no resolvable commit reference');
    }
    return hashes;
  });

const uniqueCommitHashes = [...new Set(commitHashes)];
const objectCheck = spawnSync(
  'git',
  ['cat-file', '--batch-check=%(objectname) %(objecttype)'],
  {
    encoding: 'utf8',
    input: `${uniqueCommitHashes.map((hash) => `${hash}^{commit}`).join('\n')}\n`,
  },
);
if (objectCheck.status !== 0) {
  throw new Error('unable to verify commit references in F05 diary');
}
const checkedObjects = objectCheck.stdout
  .trim()
  .split(/\r?\n/u)
  .filter(Boolean);
if (
  checkedObjects.length !== uniqueCommitHashes.length ||
  checkedObjects.some((object) => !object.endsWith(' commit'))
) {
  throw new Error('unresolved commit reference in F05 diary');
}
const citedCommits = new Set(
  checkedObjects.map((object) => object.split(' ', 1)[0]),
);
const resolvedCommit = new Map(
  uniqueCommitHashes.map((hash, index) => [
    hash,
    checkedObjects[index]?.split(' ', 1)[0],
  ]),
);
const citedStepsByCommit = new Map();
for (const line of diary.split(/\r?\n/u)) {
  const stepMatch = line.match(/^\|\s*(\d+)\s*\|/u);
  if (!stepMatch) continue;
  const commitColumn = line.split('|')[4] ?? '';
  for (const [, hash] of commitColumn.matchAll(/`([0-9a-f]{7,40})`/giu)) {
    const fullHash = resolvedCommit.get(hash);
    if (!fullHash) continue;
    const steps = citedStepsByCommit.get(fullHash) ?? new Set();
    steps.add(Number(stepMatch[1]));
    citedStepsByCommit.set(fullHash, steps);
  }
}

let baseBranch = 'origin/master';
try {
  await execute('git', ['rev-parse', '--verify', 'origin/master']);
} catch {
  baseBranch = 'master';
}
const phaseHead = process.env['GITHUB_HEAD_REF'] ? 'HEAD^2' : 'HEAD';
try {
  await execute('git', ['rev-parse', '--verify', phaseHead]);
} catch {
  throw new Error(`unable to resolve F05 phase head: ${phaseHead}`);
}
const { stdout: base } = await execute('git', [
  'merge-base',
  phaseHead,
  baseBranch,
]);
const { stdout: history } = await execute('git', [
  'log',
  `${base.trim()}..${phaseHead}`,
  '--format=%H',
]);
const phaseCommits = new Set(
  history
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean),
);
const { stdout: baseHistory } = await execute('git', [
  'rev-list',
  base.trim(),
]);
const historicalCommits = new Set(
  baseHistory
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean),
);
if (
  [...citedCommits].some(
    (hash) => !phaseCommits.has(hash) && !historicalCommits.has(hash),
  )
) {
  throw new Error('F05 diary cites a commit outside the phase range');
}
const { stdout: commitFiles } = await execute('git', [
  'log',
  `${base.trim()}..${phaseHead}`,
  '--format=COMMIT:%H',
  '--name-only',
]);
const filesByCommit = new Map();
let currentCommit;
for (const line of commitFiles.split(/\r?\n/u)) {
  if (line.startsWith('COMMIT:')) {
    currentCommit = line.slice('COMMIT:'.length);
    filesByCommit.set(currentCommit, []);
  } else if (currentCommit && line.length > 0) {
    filesByCommit.get(currentCommit)?.push(line);
  }
}
const stepScopes = new Map([
  [
    1,
    [
      /^docs\/prd_progress\.json$/u,
      /^docs\/F05-experiencia-do-participante\/implementation-progress\.md$/u,
      /^package\.json$/u,
      /^apps\/backend\/package\.json$/u,
      /^scripts\/gates\.mjs$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
      /^tests\/unit\/f05-progress\.test\.mjs$/u,
      /^tests\/integration\/payment-worker\.spec\.ts$/u,
      /^tests\/integration\/ticket-probe\.spec\.ts$/u,
    ],
  ],
  [
    2,
    [
      /^apps\/backend\/src\/domain\/ticket\/ticket\.queries\.ts$/u,
      /^apps\/backend\/src\/usecase\/ticket\/list-participant-tickets\.dto/u,
      /^apps\/backend\/src\/usecase\/ticket\/get-ticket-summary/u,
      /^apps\/backend\/src\/infra\/queries\/ticket\/ticket\.prisma-queries\.ts$/u,
    ],
  ],
  [
    3,
    [
      /^apps\/backend\/src\/domain\/ticket\/ticket\.queries\.ts$/u,
      /^apps\/backend\/src\/usecase\/ticket\/list-participant-tickets/u,
    ],
  ],
  [
    4,
    [
      /^apps\/backend\/src\/infra\/queries\/ticket\/ticket\.prisma-queries\.ts$/u,
      /^tests\/integration\/participant-tickets-query\.spec\.ts$/u,
      /^scripts\/gates\.mjs$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
    ],
  ],
  [
    5,
    [
      /^apps\/backend\/src\/infra\/http\/ticket\/list-participant-tickets\.handler\.ts$/u,
      /^apps\/backend\/src\/infra\/http\/ticket\/ticket\.routes/u,
      /^apps\/backend\/src\/main\.ts$/u,
    ],
  ],
  [
    6,
    [
      /^tests\/integration\/participant-tickets-api\.spec\.ts$/u,
    ],
  ],
  [
    7,
    [
      /^apps\/web\/lib\/ticket-api\.ts$/u,
      /^apps\/web\/tests\/ticket-api\.spec\.ts$/u,
      /^apps\/web\/tests\/bff-auth\.spec\.ts$/u,
      /^tests\/integration\/participant-list-bff\.spec\.ts$/u,
    ],
  ],
  [
    8,
    [
      /^apps\/web\/lib\/ticket-api\.ts$/u,
      /^apps\/web\/tests\/ticket-api\.spec\.ts$/u,
      /^apps\/web\/tests\/bff-auth\.spec\.ts$/u,
      /^tests\/integration\/ticket-bff\.spec\.ts$/u,
    ],
  ],
  [
    9,
    [
      /^apps\/web\/lib\/event-api/u,
      /^apps\/web\/app\/page\.tsx$/u,
      /^apps\/web\/components\/event-card\.tsx$/u,
      /^apps\/web\/tests\/event-api/u,
      /^tests\/e2e\/event-catalog\.e2e\.spec\.ts$/u,
      /^tests\/integration\/participant-storefront\.spec\.ts$/u,
      /^tests\/unit\/f05-progress\.test\.mjs$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
    ],
  ],
  [
    10,
    [
      /^apps\/web\/components\/event-card\.tsx$/u,
      /^apps\/web\/lib\/navigation\.ts$/u,
      /^apps\/web\/app\/login/u,
      /^apps\/web\/app\/register/u,
      /^apps\/web\/tests\/navigation\.spec\.ts$/u,
      /^tests\/e2e\/participant-storefront\.e2e\.spec\.ts$/u,
    ],
  ],
  [
    11,
    [
      /^apps\/web\/components\/purchase-ticket-form\.tsx$/u,
      /^apps\/web\/lib\/ticket-api\.ts$/u,
      /^apps\/web\/tests\/ticket-api\.spec\.ts$/u,
      /^apps\/web\/components\/purchase-ticket-form\.spec\.tsx$/u,
      /^tests\/e2e\/participant-storefront\.e2e\.spec\.ts$/u,
      /^tests\/e2e\/ticket-purchase\.e2e\.spec\.ts$/u,
    ],
  ],
  [
    12,
    [
      /^apps\/web\/components\/event-card\.tsx$/u,
      /^apps\/web\/components\/purchase-ticket-form\.tsx$/u,
      /^apps\/web\/app\/globals\.css$/u,
      /^apps\/web\/lib\/ticket-api\.ts$/u,
      /^apps\/web\/components\/purchase-ticket-form\.spec\.tsx$/u,
      /^tests\/integration\/participant-storefront\.spec\.ts$/u,
      /^tests\/e2e\/participant-storefront\.e2e\.spec\.ts$/u,
      /^tests\/e2e\/ticket-purchase\.e2e\.spec\.ts$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
    ],
  ],
  [
    13,
    [
      /^apps\/web\/app\/my-tickets\//u,
      /^apps\/web\/app\/page\.tsx$/u,
      /^apps\/web\/app\/globals\.css$/u,
      /^apps\/web\/lib\/ticket-api(?:\.server)?\.ts$/u,
      /^apps\/web\/tests\/ticket-api\.server\.spec\.ts$/u,
      /^tests\/e2e\/participant-tickets\.e2e\.spec\.ts$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
    ],
  ],
  [
    14,
    [
      /^apps\/web\/app\/my-tickets\//u,
      /^apps\/web\/app\/globals\.css$/u,
      /^apps\/web\/lib\/ticket-presenter/u,
      /^apps\/web\/lib\/ticket-api\.ts$/u,
      /^apps\/web\/components\/purchase-ticket-form\.tsx$/u,
      /^apps\/web\/vitest\.config\.ts$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
      /^tests\/e2e\/participant-tickets\.e2e\.spec\.ts$/u,
    ],
  ],
  [
    15,
    [
      /^apps\/web\/app\/my-tickets\//u,
      /^apps\/web\/components\/copy-ticket-code/u,
      /^apps\/web\/app\/globals\.css$/u,
      /^apps\/web\/package\.json$/u,
      /^apps\/web\/vitest\.config\.ts$/u,
      /^package-lock\.json$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
      /^tests\/e2e\/participant-tickets\.e2e\.spec\.ts$/u,
    ],
  ],
  [
    16,
    [
      /^apps\/web\/app\/my-tickets\//u,
      /^apps\/web\/lib\/ticket-api(?:\.server)?\.ts$/u,
      /^apps\/web\/tests\/ticket-api(?:\.server)?\.spec\.ts$/u,
      /^tests\/e2e\/participant-tickets\.e2e\.spec\.ts$/u,
    ],
  ],
  [
    17,
    [
      /^apps\/web\/components\/purchase-ticket-form\.tsx$/u,
      /^apps\/web\/app\/globals\.css$/u,
      /^apps\/web\/lib\/ticket-api\.ts$/u,
      /^apps\/web\/app\/my-tickets\//u,
      /^tests\/e2e\/ticket-purchase\.e2e\.spec\.ts$/u,
      /^tests\/e2e\/participant-(?:storefront|tickets|network)\.e2e\.spec\.ts$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
    ],
  ],
  [
    18,
    [
      /^tests\/e2e\/participant-storefront\.e2e\.spec\.ts$/u,
      /^tests\/e2e\/ticket-purchase\.e2e\.spec\.ts$/u,
      /^docs\/F05-experiencia-do-participante\/phase-05-step-18-evidence\.md$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
    ],
  ],
  [
    19,
    [
      /^tests\/e2e\/participant-tickets\.e2e\.spec\.ts$/u,
      /^tests\/e2e\/ticket-purchase\.e2e\.spec\.ts$/u,
      /^docs\/F05-experiencia-do-participante\/phase-05-step-19-evidence\.md$/u,
    ],
  ],
  [
    20,
    [
      /^\.gitattributes$/u,
      /^\.env\.test$/u,
      /^apps\/backend\/prisma\/f05-fixtures\.ts$/u,
      /^apps\/backend\/prisma\/seed\.ts$/u,
      /^apps\/web\/components\/purchase-ticket-form\.tsx$/u,
      /^docs\/F05-experiencia-do-participante\/eval-report-/u,
      /^docs\/F05-experiencia-do-participante\/eval-screenshots-/u,
      /^docs\/F05-experiencia-do-participante\/phase-05-step-20-evidence\.md$/u,
      /^docs\/F05-experiencia-do-participante\/phase-05-step-20-sha256\.txt$/u,
      /^tests\/integration\/f05-contract-prerequisites\.spec\.ts$/u,
      /^tests\/integration\/helpers\/run-seed\.ts$/u,
      /^tests\/integration\/ticket-pii\.spec\.ts$/u,
      /^tests\/unit\/f05-progress\.test\.mjs$/u,
      /^tests\/e2e\/ticket-purchase\.e2e\.spec\.ts$/u,
      /^tests\/unit\/quality-config\.test\.mjs$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
      /^scripts\/up\.mjs$/u,
    ],
  ],
  [
    21,
    [
      /^docs\/F05-experiencia-do-participante\/phase-05-step-21-evidence\.md$/u,
      /^docs\/F05-experiencia-do-participante\/phase-05-step-20-sha256\.txt$/u,
      /^scripts\/up\.mjs$/u,
      /^scripts\/validate-f05-progress\.mjs$/u,
      /^tests\/unit\/f05-progress\.test\.mjs$/u,
    ],
  ],
]);
for (const line of diary.split(/\r?\n/u)) {
  const stepMatch = line.match(/^\|\s*(\d+)\s*\|/u);
  if (!stepMatch) continue;
  const step = Number(stepMatch[1]);
  const scope = stepScopes.get(step);
  if (!scope) continue;
  const commitColumn = line.split('|')[4] ?? '';
  for (const [, shortHash] of commitColumn.matchAll(
    /`([0-9a-f]{7,40})`/giu,
  )) {
    const fullHash = resolvedCommit.get(shortHash);
    const files = fullHash ? filesByCommit.get(fullHash) : undefined;
    if (fullHash && historicalCommits.has(fullHash)) continue;
    const productiveFiles =
      files?.filter(
        (path) =>
          !(
            path === 'docs/prd_progress.json' ||
            path ===
              'docs/F05-experiencia-do-participante/implementation-progress.md'
          ),
      ) ?? [];
    const onlyAuditFiles =
      files !== undefined &&
      files.length > 0 &&
      files.every(
        (path) =>
          path === 'docs/prd_progress.json' ||
          path ===
            'docs/F05-experiencia-do-participante/implementation-progress.md',
      );
    const stepHasProductiveCommit = [
      ...commitColumn.matchAll(/`([0-9a-f]{7,40})`/giu),
    ].some(([, candidate]) => {
      const candidateFiles = filesByCommit.get(resolvedCommit.get(candidate));
      return candidateFiles?.some(
        (path) =>
          path !== 'docs/prd_progress.json' &&
          path !==
            'docs/F05-experiencia-do-participante/implementation-progress.md' &&
          scope.some((pattern) => pattern.test(path)),
      );
    });
    if (
      (!onlyAuditFiles || (!stepHasProductiveCommit && step !== 1)) &&
      (!files?.some((path) => scope.some((pattern) => pattern.test(path))) ||
        (step !== 1 && productiveFiles.length === 0))
    ) {
      throw new Error(
        `F05 diary step ${step} cites a commit outside its scope: ${shortHash}`,
      );
    }
  }
}
for (const [fullHash, steps] of citedStepsByCommit) {
  if (historicalCommits.has(fullHash)) continue;
  const commitPaths = filesByCommit.get(fullHash) ?? [];
  const onlyAuditCommit =
    commitPaths.length > 0 &&
    commitPaths.every(
      (path) =>
        path === 'docs/prd_progress.json' ||
        path ===
          'docs/F05-experiencia-do-participante/implementation-progress.md',
    );
  for (const path of commitPaths) {
    if (
      path === 'docs/prd_progress.json' ||
      path ===
        'docs/F05-experiencia-do-participante/implementation-progress.md'
    ) {
      continue;
    }
    const covered = [...steps].some((step) => {
      const scope = stepScopes.get(step);
      if (scope?.some((pattern) => pattern.test(path))) return true;
      if (!onlyAuditCommit || step === 1 || !scope) return false;

      const stepLine =
        diary
          .split(/\r?\n/u)
          .find((line) =>
            new RegExp(`^\\|\\s*${step}\\s*\\|`, 'u').test(line),
          ) ?? '';
      const citedForStep = [
        ...stepLine.matchAll(/`([0-9a-f]{7,40})`/giu),
      ].map((match) => match[1]);
      return citedForStep.some((hash) =>
        filesByCommit.get(resolvedCommit.get(hash))?.some(
          (candidate) =>
            candidate !== 'docs/prd_progress.json' &&
            candidate !==
              'docs/F05-experiencia-do-participante/implementation-progress.md' &&
            scope.some((pattern) => pattern.test(candidate)),
        ),
      );
    });
    if (!covered) {
      throw new Error(
        `F05 diary does not associate ${path} with a cited step`,
      );
    }
  }
}
const { stdout: headFiles } = await execute('git', [
  'diff-tree',
  '--no-commit-id',
  '--name-only',
  '-r',
  phaseHead,
]);
const auditPaths = new Set([
  'docs/prd_progress.json',
  'docs/F05-experiencia-do-participante/implementation-progress.md',
]);
const headFileList = headFiles
  .trim()
  .split(/\r?\n/u)
  .filter(Boolean);
const hasLedgerUpdate = headFileList.some(
  (path) =>
    path === 'docs/prd_progress.json' ||
    path ===
      'docs/F05-experiencia-do-participante/implementation-progress.md',
);
const headIsAuditOnly =
  hasLedgerUpdate &&
  headFileList.length > 0 &&
  headFileList.every((path) => auditPaths.has(path));
const phaseHistory = history
  .trim()
  .split(/\r?\n/u)
  .filter(Boolean);
const previousCommits = headIsAuditOnly ? phaseHistory.slice(1) : phaseHistory;
const missingCommits = previousCommits.filter(
  (hash) => !citedCommits.has(hash),
);
if (missingCommits.length > 0) {
  throw new Error(
    `F05 diary omits phase commits: ${missingCommits.join(', ')}`,
  );
}

console.log('F05 progress tracking is auditable');
