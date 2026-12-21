import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface RunMakeFeatureParams {
  rootDir: string;
  featureName: string;
}

export function runMakeFeatureCommand({ rootDir, featureName }: RunMakeFeatureParams): void {
  if (!/^[a-z][a-z0-9-]*$/.test(featureName)) {
    process.stderr.write('Feature name must be kebab-case (e.g. wish-lists).\n');
    process.exitCode = 1;
    return;
  }

  const featureDir = resolve(rootDir, 'apps/api/src/features', featureName);
  if (existsSync(featureDir)) {
    process.stderr.write(`Feature directory already exists: ${featureDir}\n`);
    process.exitCode = 1;
    return;
  }

  const pascalName = featureName
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

  mkdirSync(featureDir, { recursive: true });

  const routesFile = `import { createRoute, z } from '@hono/zod-openapi';

export const list${pascalName}Route = createRoute({
  method: 'get',
  path: '/',
  operationId: 'list${pascalName}',
  tags: ['${featureName}'],
  summary: 'List ${featureName} items',
  responses: {
    200: {
      description: 'List of ${featureName} items',
      content: {
        'application/json': {
          schema: z.object({
            items: z.array(z.object({ id: z.string() })),
          }),
        },
      },
    },
  },
});
`;

  const serviceFile = `export interface ${pascalName}Item {
  id: string;
}

export async function list${pascalName}Items(): Promise<Array<${pascalName}Item>> {
  return [];
}
`;

  const handlersFile = `import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import { list${pascalName}Route } from './${featureName}.routes.ts';
import { list${pascalName}Items } from './${featureName}.service.ts';

export function create${pascalName}Router() {
  const routes = [
    defineOpenAPIRoute({
      route: list${pascalName}Route,
      handler: async (c) => {
        const items = await list${pascalName}Items();
        return c.json({ items }, 200);
      },
      addRoute: true,
    }),
  ] as const;

  return new OpenAPIHono().openapiRoutes(routes);
}
`;

  writeFileSync(resolve(featureDir, `${featureName}.routes.ts`), routesFile, 'utf8');
  writeFileSync(resolve(featureDir, `${featureName}.service.ts`), serviceFile, 'utf8');
  writeFileSync(resolve(featureDir, `${featureName}.handlers.ts`), handlersFile, 'utf8');

  process.stdout.write(
    `Scaffolded vertical-slice feature in apps/api/src/features/${featureName}/\n`,
  );
  process.stdout.write(
    `Next steps:\n  1. Register create${pascalName}Router() and routes in apps/api/src/routes.ts\n  2. Run \`pnpm run api:sync\` to regenerate OpenAPI, @starter/apikit (TanStack Query + MSW), and @starter/contracts Zod schemas\n`,
  );
}
