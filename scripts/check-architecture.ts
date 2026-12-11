import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

type Violation = {
  file: string;
  rule: string;
  message: string;
};

const sourceRoot = 'src';
const violations: Violation[] = [];

function walk(directory: string): string[] {
  if (!existsSync(directory)) return [];

  const files: string[] = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

function normalize(path: string): string {
  return path.replaceAll('\\', '/');
}

function report(file: string, rule: string, message: string): void {
  violations.push({ file, rule, message });
}

const allFiles = walk(sourceRoot);
const productionFiles = allFiles.filter(
  (file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'),
);

const sharedDirectory = join(sourceRoot, 'domain', '_shared');
if (existsSync(sharedDirectory)) {
  const allowed = new Set(['id.vo.ts', 'errors.ts', 'unit-of-work.ts', 'pagination.ts']);
  for (const file of allFiles.filter((file) => dirname(file) === sharedDirectory)) {
    if (file.endsWith('.spec.ts')) continue;
    if (!allowed.has(basename(file))) {
      report(file, 'shared-whitelist', 'domain/_shared only accepts the canonical shared contracts.');
    }
  }
}

const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
for (const file of allFiles) {
  if (!basename(file).startsWith('.') && !kebabCase.test(basename(file))) {
    report(file, 'kebab-case', `File name must be kebab-case: ${basename(file)}`);
  }
}

for (const file of productionFiles) {
  const path = normalize(file);
  const name = basename(file);

  if (file.endsWith('.usecase.ts')) {
    const source = readFileSync(file, 'utf8');
    const methodMatches = [...source.matchAll(/^\s*(?:public\s+)?(?:async\s+)?([a-z]\w*)\s*\(/gm)]
      .map((match) => match[1])
      .filter(
        (method) =>
          !['constructor', 'if', 'for', 'while', 'switch', 'catch'].includes(
            method,
          ),
      );
    if (methodMatches.length !== 1 || methodMatches[0] !== 'execute') {
      report(file, 'usecase-single-execute', 'A use case must expose only execute(input).');
    }
    if (!existsSync(file.replace(/\.usecase\.ts$/, '.dto.ts'))) {
      report(file, 'missing-dto', 'A use case must have a sibling DTO file.');
    }
  }

  if (file.endsWith('.entity.ts')) {
    const source = readFileSync(file, 'utf8');
    if (!/private\s+constructor\s*\(/.test(source)) {
      report(file, 'entity-private-constructor', 'Entities require a private constructor.');
    }
    if (!/static\s+create\s*\(/.test(source) || !/static\s+restore\s*\(/.test(source)) {
      report(file, 'entity-factories', 'Entities require distinct create and restore factories.');
    }
  }

  if (file.endsWith('.vo.ts') && !file.endsWith('id.vo.ts')) {
    const source = readFileSync(file, 'utf8');
    if (!/(?:private|protected)\s+constructor\s*\(/.test(source) || !/static\s+create\s*\(/.test(source)) {
      report(file, 'value-object-factory', 'Value objects require a validating factory and private constructor.');
    }
  }

  if (path.includes('/domain/') && /(?:^|\n)\s*(?:public\s+|private\s+|protected\s+)?set\s+\w+\s*\(/.test(readFileSync(file, 'utf8'))) {
    report(file, 'domain-no-setter', 'Domain objects use domain-named mutation methods, not setters.');
  }

  const expectedSuffix = [
    [/^src\/domain\/(?!_shared)[^/]+\//, /\.(?:entity|input|vo|repository|queries|gateway|policy)\.ts$|^errors\.ts$|\.spec\.ts$/],
    [/^src\/usecase\/[^/]+\//, /\.(?:usecase|dto)\.ts$|\.spec\.ts$/],
    [/^src\/infra\/repository\/[^/]+\//, /\.(?:[a-z-]+\.)?repository\.ts$|\.(?:prisma|in-memory)-repository\.ts$|\.mapper\.ts$|\.spec\.ts$/],
    [/^src\/infra\/gateway\/[^/]+\//, /\.gateway\.ts$|\.spec\.ts$/],
    [/^src\/infra\/http\/(?!middleware|cookies)[^/]+\//, /\.(?:handler|routes)\.ts$|\.spec\.ts$/],
    [/^src\/infra\/http\/cookies\//, /-cookie\.ts$/],
  ] as const;

  for (const [directoryPattern, suffixPattern] of expectedSuffix) {
    if (directoryPattern.test(path) && !suffixPattern.test(name)) {
      report(file, 'naming-suffix', `Unexpected file name in ${dirname(path)}.`);
    }
  }
}

for (const spec of allFiles.filter((file) => file.endsWith('.spec.ts'))) {
  const source = spec.replace(/\.spec\.ts$/, '.ts');
  if (!existsSync(source)) {
    report(spec, 'orphan-test', `Expected sibling source ${relative('.', source)}.`);
  }
}

if (violations.length > 0) {
  console.error(`check-architecture: ${violations.length} violation(s)`);
  for (const violation of violations) {
    console.error(`[${violation.rule}] ${violation.file}: ${violation.message}`);
  }
  process.exitCode = 1;
} else {
  console.log('check-architecture: no violations');
}
