import js from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

const processAccessPlugin = {
  rules: {
    'no-process-access': {
      meta: {
        type: 'problem',
        docs: {
          description: 'Restricts process access to the composition/configuration boundary.',
        },
        schema: [],
      },
      create(context) {
        function report(node) {
          context.report({
            node,
            message: 'Environment/process access is centralized in config/env.ts or main.ts.',
          });
        }

        function isGlobalObject(node) {
          return (
            node?.type === 'Identifier' &&
            ['global', 'globalThis'].includes(node.name)
          );
        }

        return {
          Identifier(node) {
            if (!['global', 'globalThis', 'process'].includes(node.name)) return;

            const parent = node.parent;
            if (
              parent.type === 'MemberExpression' &&
              parent.property === node &&
              !(
                parent.object.type === 'Identifier' &&
                ['global', 'globalThis'].includes(parent.object.name)
              )
            ) {
              return;
            }
            if (
              (parent.type === 'MethodDefinition' ||
                parent.type === 'PropertyDefinition' ||
                parent.type === 'TSMethodSignature') &&
              parent.key === node
            ) {
              return;
            }
            if (
              parent.type === 'Property' &&
              parent.key === node &&
              !parent.shorthand
            ) {
              return;
            }
            if (
              (parent.type === 'VariableDeclarator' && parent.id === node) ||
              ['FunctionDeclaration', 'FunctionExpression'].includes(parent.type)
            ) {
              return;
            }

            report(node);
          },
          Literal(node) {
            if (
              node.value === 'process' &&
              node.parent.type === 'MemberExpression' &&
              node.parent.computed &&
              isGlobalObject(node.parent.object)
            ) {
              report(node);
            }
          },
          TemplateLiteral(node) {
            if (
              node.expressions.length === 0 &&
              node.quasis[0]?.value.cooked === 'process' &&
              node.parent.type === 'MemberExpression' &&
              node.parent.computed &&
              isGlobalObject(node.parent.object)
            ) {
              report(node);
            }
          },
          VariableDeclarator(node) {
            if (node.id.type !== 'ObjectPattern' || !isGlobalObject(node.init)) return;

            for (const property of node.id.properties) {
              if (property.type !== 'Property') continue;
              const key = property.key;
              if (
                (key.type === 'Identifier' && key.name === 'process') ||
                (key.type === 'Literal' && key.value === 'process')
              ) {
                report(key);
              }
            }
          },
        };
      },
    },
  },
};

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
    plugins: {
      catraca: processAccessPlugin,
    },
    rules: {
      'catraca/no-process-access': 'error',
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read process.env only in src/config/env.ts.',
        },
      ],
    },
  },
  {
    files: ['apps/backend/src/domain/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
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
        {
          selector: 'TryStatement',
          message: 'Handlers delegate errors to the central HTTP error handler.',
        },
      ],
    },
  },
];
