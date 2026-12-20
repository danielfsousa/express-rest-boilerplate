import { defineConfig } from 'orval';

export default defineConfig({
  web: {
    input: {
      target: './apps/api/openapi.json',
    },
    output: {
      mode: 'tags-split',
      target: './apps/web/src/lib/api/generated',
      schemas: './apps/web/src/lib/api/generated/model',
      packageJson: './apps/web/package.json',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      mock: {
        indexMockFiles: true,
        generators: [
          {
            type: 'msw',
            delay: 0,
            useExamples: true,
          },
        ],
      },
      override: {
        mock: {
          exactOptional: true,
        },
        mutator: {
          path: './apps/web/src/lib/api-mutator.ts',
          name: 'customFetch',
        },
        query: {
          version: 5,
          signal: true,
        },
        fetch: {
          includeHttpResponseReturnType: false,
        },
      },
    },
  },
  contractsZod: {
    input: {
      target: './apps/api/openapi.json',
    },
    output: {
      mode: 'tags-split',
      target: './packages/contracts/src/generated',
      packageJson: './packages/contracts/package.json',
      client: 'zod',
      fileExtension: '.zod.ts',
      clean: true,
      override: {
        zod: {
          version: 4,
          exactOptional: true,
          generateReusableSchemas: true,
          generateMeta: true,
        },
      },
    },
  },
});
