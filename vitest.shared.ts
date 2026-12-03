import { defineConfig } from 'vitest/config';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

export const repositoryRoot = fileURLToPath(new URL('.', import.meta.url));

loadEnvFile(join(repositoryRoot, '.env.test'));

export function createVitestConfig(root: string, include: string[]) {
  return defineConfig({
    root,
    test: {
      environment: 'node',
      include,
    },
  });
}
