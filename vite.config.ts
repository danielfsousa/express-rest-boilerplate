import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'vite-plus';

const allCloudflareRules = cloudflare.rules ?? {};
const baseRules = Object.fromEntries(
  Object.entries(allCloudflareRules).filter(
    ([rule]) => !rule.startsWith('react/') && !rule.startsWith('jsx-a11y/'),
  ),
);
const reactRules = Object.fromEntries(
  Object.entries(allCloudflareRules).filter(([rule]) => rule.startsWith('react/')),
);
const jsxA11yRules = Object.fromEntries(
  Object.entries(allCloudflareRules).filter(([rule]) => rule.startsWith('jsx-a11y/')),
);
const baseOverrides = (cloudflare.overrides ?? []).filter(
  (override) => !Object.keys(override.rules ?? {}).some((rule) => rule.startsWith('vitest/')),
);
const vitestOverrides = (cloudflare.overrides ?? []).filter((override) =>
  Object.keys(override.rules ?? {}).some((rule) => rule.startsWith('vitest/')),
);

export default defineConfig({
  defaultPackage: './apps/web',
  resolve: {
    conditions: ['@starter/source'],
  },
  staged: {
    '*': 'vp check --fix',
  },
  run: {
    cache: {
      tasks: true,
      scripts: false,
    },
    tasks: {
      'task:check': {
        command: 'vp check',
        cache: {
          input: [{ auto: true }, '!coverage/**', '!playwright-report/**', '!test-results/**'],
          output: [],
        },
      },
      'task:lint': {
        command: 'vp lint',
        cache: {
          input: [{ auto: true }, '!coverage/**', '!playwright-report/**', '!test-results/**'],
          output: [],
        },
      },
      'task:typecheck': {
        command: 'vp check --no-fmt --no-lint',
        cache: {
          input: [{ auto: true }, '!coverage/**', '!playwright-report/**', '!test-results/**'],
          output: [],
        },
      },
    },
  },
  lint: {
    ...cloudflare,
    plugins: ['typescript', 'import', 'oxc', 'promise', 'unicorn'],
    env: {
      builtin: true,
      es2024: true,
      node: true,
    },
    settings: {
      react: {
        version: '19.3.1',
      },
      'jsx-a11y': {
        polymorphicPropName: 'as',
      },
    },
    rules: {
      ...baseRules,
      'max-params': ['error', { max: 3 }],
      'typescript/no-deprecated': 'error',
    },
    ignorePatterns: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.tanstack/**',
      '**/.output/**',
      '**/storybook-static/**',
      '**/routeTree.gen.ts',
      'apps/storybook/public/mockServiceWorker.js',
      '.agents/**',
      '.claude/**',
      'load-tests/**/*.k6.js',
      'packages/i18n/src/paraglide/**',
      'packages/contracts/src/generated/**',
      'packages/apikit/src/generated/**',
      '**/env.d.ts',
    ],
    overrides: [
      ...baseOverrides,
      {
        files: [
          'apps/web/**/*.{ts,tsx}',
          'apps/storybook/**/*.{ts,tsx}',
          'packages/ui/**/*.{ts,tsx}',
        ],
        plugins: ['react', 'jsx-a11y'],
        env: {
          browser: true,
        },
        rules: {
          ...reactRules,
          ...jsxA11yRules,
        },
      },
      {
        files: ['packages/email/**/*.{ts,tsx}'],
        plugins: ['react'],
        rules: {
          ...reactRules,
        },
      },
      ...vitestOverrides.map((override) => ({
        ...override,
        files: ['apps/**/*.{test,spec}.{ts,tsx}', 'packages/**/*.{test,spec}.{ts,tsx}'],
        plugins: ['vitest' as const],
      })),
      {
        files: ['apps/api/src/**/*.ts'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: ['node:*'],
                  message:
                    'Direct node:* imports are forbidden in apps/api/src/** (ADR-0005). Route runtime capabilities through @starter/runtime.',
                },
              ],
            },
          ],
        },
      },
      {
        files: ['apps/web/src/features/**/*.ts', 'apps/web/src/features/**/*.tsx'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: [
                    '../../*/components/*',
                    '../../*/hooks/*',
                    '../../*/api/*',
                    '../../*/types/*',
                  ],
                  message: 'Cross-feature imports must go through the feature index.ts barrel.',
                },
              ],
            },
          ],
        },
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  fmt: {
    singleQuote: true,
    semi: true,
    ignorePatterns: [
      '**/env.d.ts',
      '.agents/**',
      '.claude/**',
      'load-tests/**/*.k6.js',
      'packages/i18n/src/paraglide/**',
      'packages/contracts/src/generated/**',
      'packages/apikit/src/generated/**',
      '**/routeTree.gen.ts',
      'apps/storybook/public/mockServiceWorker.js',
      '**/storybook-static/**',
    ],
  },
  test: {
    setupFiles: ['./scripts/vitest-varlock-setup.ts'],
    include: [
      'packages/*/src/**/*.test.ts',
      'packages/*/src/**/*.test.tsx',
      'packages/*/test/**/*.test.ts',
      'apps/*/src/**/*.test.ts',
      'apps/*/src/**/*.test.tsx',
      'apps/*/test/**/*.test.ts',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: [
        'packages/*/src/**/*.ts',
        'packages/*/src/**/*.tsx',
        'apps/api/src/features/**/*.ts',
      ],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.stories.tsx',
        '**/story-frame.tsx',
        '**/index.ts',
        'packages/db/src/schema/**',
        'packages/contracts/src/generated/**',
        'packages/i18n/src/paraglide/**',
        'packages/runtime/src/bun.ts',
        'packages/runtime/src/types.ts',
        'packages/ui/.storybook/**',
      ],
      thresholds: {
        lines: 80,
      },
    },
  },
});
