import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/{unit,integration}/**/*.{spec,test}.{ts,tsx,mjs}'],
    passWithNoTests: true,
  },
});
