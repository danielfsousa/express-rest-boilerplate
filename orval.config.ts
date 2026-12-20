import { defineConfig } from 'orval';

export default defineConfig({
  apiClient: {
    input: {
      target: './packages/contracts/openapi.json',
    },
    output: {
      mode: 'tags-split',
      target: './packages/api-client/src/generated',
      schemas: './packages/api-client/src/generated/model',
      packageJson: './packages/api-client/package.json',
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
          path: './packages/api-client/src/mutator.ts',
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
      target: './packages/contracts/openapi.json',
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
