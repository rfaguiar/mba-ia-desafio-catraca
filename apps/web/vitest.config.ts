import { fileURLToPath } from 'node:url';
import { createVitestConfig } from '../../vitest.shared.js';

const root = fileURLToPath(new URL('.', import.meta.url));

export default createVitestConfig(root, [
  'tests/**/*.spec.ts',
  'lib/**/*.spec.ts',
]);
