import { fileURLToPath } from 'node:url';
import { createVitestConfig } from '../../vitest.shared.js';

const root = fileURLToPath(new URL('.', import.meta.url));

export default createVitestConfig(root, ['src/**/*.spec.ts', 'tests/**/*.spec.ts']);
