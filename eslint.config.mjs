import js from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

const processRestrictions = [
  {
    selector: "MemberExpression[object.name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "MemberExpression[property.name='process'][object.name='global']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "MemberExpression[property.name='process'][object.name='globalThis']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector:
      "MemberExpression[computed=true][property.value='process'][object.name='global']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector:
      "MemberExpression[computed=true][property.value='process'][object.name='globalThis']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "VariableDeclarator[init.type='Identifier'][init.name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "AssignmentExpression[right.type='Identifier'][right.name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "CallExpression[callee.name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "CallExpression[arguments.0.name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "CallExpression[arguments.1.name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "CallExpression[arguments.2.name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
  {
    selector: "ReturnStatement > Identifier[name='process']",
    message: 'Environment/process access is centralized in config/env.ts or main.ts.',
  },
];

export default [
  {
    ignores: [
      '.agents/**',
      '.git/**',
      '.next/**',
      'coverage/**',
      'dist/**',
      'docs/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-undef': 'off',
      'no-unused-vars': 'off',
    },
  },
  {
    files: ['**/*.d.ts'],
    rules: {
      'no-unused-vars': 'off',
    },
  },
  {
    files: ['apps/backend/src/**/*.ts'],
    ignores: ['apps/backend/src/config/env.ts', 'apps/backend/src/main.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read process.env only in src/config/env.ts.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...processRestrictions,
      ],
    },
  },
  {
    files: ['apps/backend/src/domain/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...processRestrictions,
        {
          selector: 'MethodDefinition[kind="set"]',
          message: 'Domain mutation uses domain-named methods, not setters.',
        },
      ],
    },
  },
  {
    files: ['apps/backend/src/infra/http/**/*.handler.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...processRestrictions,
        {
          selector: 'TryStatement',
          message: 'Handlers delegate errors to the central HTTP error handler.',
        },
      ],
    },
  },
];
