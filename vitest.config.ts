import { createVitestConfig, repositoryRoot } from './vitest.shared.js';

export default createVitestConfig(
  repositoryRoot,
  ['tests/{unit,integration}/**/*.{spec,test}.{ts,tsx,mjs}'],
);
