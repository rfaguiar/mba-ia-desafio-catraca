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
        const globalAliases = new Set();

        function report(node) {
          context.report({
            node,
            message: 'Environment/process access is centralized in config/env.ts or main.ts.',
          });
        }

        function isUnshadowedGlobal(node) {
          if (
            node?.type !== 'Identifier' ||
            !['global', 'globalThis', 'process'].includes(node.name)
          ) {
            return false;
          }

          let scope = context.sourceCode.getScope(node);
          while (scope) {
            const variable = scope.set.get(node.name);
            if (variable) return variable.defs.length === 0;
            scope = scope.upper;
          }
          return true;
        }

        function variableFor(node) {
          if (node?.type !== 'Identifier') return undefined;

          let scope = context.sourceCode.getScope(node);
          while (scope) {
            const reference =
              scope.references.find((candidate) => candidate.identifier === node) ??
              scope.through.find((candidate) => candidate.identifier === node);
            if (reference?.resolved) return reference.resolved;

            const variable = scope.set.get(node.name);
            if (variable) return variable;
            const scopedVariable = scope.variables.find(
              (candidate) => candidate.name === node.name,
            );
            if (scopedVariable) return scopedVariable;
            scope = scope.upper;
          }
          return undefined;
        }

        function isAlias(node) {
          const variable = variableFor(node);
          return variable !== undefined && globalAliases.has(variable);
        }

        function isGlobalSource(node) {
          return (
            (isUnshadowedGlobal(node) && node.name !== 'process') ||
            isAlias(node)
          );
        }

        function staticPropertyName(memberOrProperty) {
          if (
            memberOrProperty.type === 'Property' &&
            !memberOrProperty.computed &&
            memberOrProperty.key.type === 'Identifier'
          ) {
            return memberOrProperty.key.name;
          }
          if (
            memberOrProperty.type === 'MemberExpression' &&
            !memberOrProperty.computed &&
            memberOrProperty.property.type === 'Identifier'
          ) {
            return memberOrProperty.property.name;
          }

          const property =
            memberOrProperty.type === 'Property'
              ? memberOrProperty.key
              : memberOrProperty.property;
          if (property.type === 'Literal' && typeof property.value === 'string') {
            return property.value;
          }
          if (
            property.type === 'TemplateLiteral' &&
            property.expressions.length === 0
          ) {
            return property.quasis[0]?.value.cooked;
          }
          return undefined;
        }

        function staticStringValue(node) {
          if (node?.type === 'Literal' && typeof node.value === 'string') {
            return node.value;
          }
          if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
            return node.quasis[0]?.value.cooked;
          }
          return undefined;
        }

        function isSafeReflectiveRead(node) {
          const call = node.parent;
          if (
            call.type !== 'CallExpression' ||
            call.arguments[0] !== node ||
            call.callee.type !== 'MemberExpression' ||
            call.callee.object.type !== 'Identifier' ||
            call.callee.object.name !== 'Reflect' ||
            call.callee.property.type !== 'Identifier' ||
            !['get', 'has'].includes(call.callee.property.name)
          ) {
            return false;
          }

          const property = staticStringValue(call.arguments[1]);
          return property !== undefined && property !== 'process';
        }

        function inspectObjectPattern(pattern) {
          for (const property of pattern.properties) {
            if (property.type === 'RestElement') {
              report(property);
              continue;
            }
            const name = staticPropertyName(property);
            if (name === undefined || name === 'process') report(property);
          }
        }

        function registerAlias(identifier) {
          const variable = variableFor(identifier);
          if (variable) globalAliases.add(variable);
        }

        return {
          Identifier(node) {
            const isActualGlobal = isUnshadowedGlobal(node);
            const isTrackedAlias = isAlias(node);
            if (!isActualGlobal && !isTrackedAlias) return;

            const parent = node.parent;
            if (
              parent.type === 'MemberExpression' &&
              parent.property === node
            ) {
              return;
            }
            if (
              node.name !== 'process' &&
              parent.type === 'MemberExpression' &&
              parent.object === node
            ) {
              return;
            }
            if (
              (parent.type === 'MethodDefinition' ||
                parent.type === 'PropertyDefinition' ||
                parent.type === 'TSPropertySignature' ||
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
            if (isSafeReflectiveRead(node)) return;
            if (
              parent.type === 'VariableDeclarator' &&
              parent.id === node
            ) {
              return;
            }
            if (
              (isTrackedAlias || node.name !== 'process') &&
              (
              (parent.type === 'VariableDeclarator' &&
                parent.init === node &&
                ['Identifier', 'ObjectPattern'].includes(parent.id.type)) ||
              (parent.type === 'AssignmentExpression' &&
                parent.right === node &&
                ['Identifier', 'ObjectPattern'].includes(parent.left.type))
              )
              ||
              ['FunctionDeclaration', 'FunctionExpression'].includes(parent.type)
            ) {
              return;
            }

            report(node);
          },
          MemberExpression(node) {
            if (!isGlobalSource(node.object)) return;
            const name = staticPropertyName(node);
            if (name === undefined || name === 'process') report(node);
          },
          VariableDeclarator(node) {
            if (!isGlobalSource(node.init)) return;

            if (node.id.type === 'Identifier') {
              registerAlias(node.id);
            } else if (node.id.type === 'ObjectPattern') {
              inspectObjectPattern(node.id);
            }
          },
          AssignmentExpression(node) {
            if (!isGlobalSource(node.right)) return;

            if (node.left.type === 'Identifier') {
              registerAlias(node.left);
            } else if (node.left.type === 'ObjectPattern') {
              inspectObjectPattern(node.left);
            } else {
              report(node);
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
      '**/.next/**',
      'coverage/**',
      '**/dist/**',
      'apps/backend/generated/**',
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
