import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vitest/config';
import { createVitestConfig } from '../../vitest.shared.js';

const root = fileURLToPath(new URL('.', import.meta.url));

export default mergeConfig(
  createVitestConfig(root, [
    'tests/**/*.spec.ts',
    'lib/**/*.spec.ts',
    'components/**/*.spec.tsx',
  ]),
  defineConfig({
    plugins: [react()],
  }),
);
