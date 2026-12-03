/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-no-outer-layers',
      severity: 'error',
      comment: 'domain must remain independent from application, infrastructure and configuration.',
      from: { path: '^src/domain/' },
      to: { path: '^src/(usecase|infra|config)/' },
    },
    {
      name: 'usecase-no-infra',
      severity: 'error',
      comment: 'use cases depend on domain ports, never infrastructure adapters.',
      from: { path: '^src/usecase/' },
      to: { path: '^src/infra/' },
    },
    {
      name: 'usecase-no-config',
      severity: 'error',
      comment: 'use cases receive configuration through constructors.',
      from: { path: '^src/usecase/' },
      to: { path: '^src/config/' },
    },
    {
      name: 'no-prisma-in-inner-layers',
      severity: 'error',
      comment: 'Prisma is infrastructure and cannot leak into domain or use cases.',
      from: { path: '^src/(domain|usecase)/' },
      to: { path: '^node_modules/(@prisma/client|prisma)/' },
    },
    {
      name: 'domain-no-external-io',
      severity: 'error',
      comment: 'Domain and use cases may use only explicitly safe value/validation libraries.',
      from: { path: '^src/(domain|usecase)/' },
      to: {
        path: '^node_modules/',
        pathNot: '^node_modules/(zod|valibot|class-validator|date-fns|dayjs|decimal\\.js|big\\.js|uuid)(/|$)',
      },
    },
    {
      name: 'no-node-io-in-inner-layers',
      severity: 'error',
      comment: 'Node core I/O and process APIs belong to infrastructure.',
      from: { path: '^src/(domain|usecase)/' },
      to: { path: '^(node:)?(fs|fs/promises|http|https|net|tls|dgram|child_process|worker_threads|process)$' },
    },
    {
      name: 'no-tests-in-production',
      severity: 'error',
      comment: 'Production modules cannot import test support.',
      from: { path: '^src/', pathNot: '\\.spec\\.ts$' },
      to: { path: '^tests/' },
    },
    {
      name: 'no-barrel-imports',
      severity: 'error',
      comment: 'Import concrete modules; infra/http/index.ts is the only barrel.',
      from: { path: '^src/' },
      to: {
        path: '^src/.*/index\\.ts$',
        pathNot: '^src/infra/http/index\\.ts$',
      },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
      mainFields: ['main', 'types'],
    },
  },
};
