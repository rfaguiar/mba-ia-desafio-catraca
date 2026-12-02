import { defineConfig } from 'vitest/config';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
loadEnvFile(join(root, '.env.test'));

export default defineConfig({
  root,
  test: {
    environment: 'node',
    include: ['tests/{unit,integration}/**/*.{spec,test}.{ts,tsx,mjs}'],
    passWithNoTests: true,
  },
});
