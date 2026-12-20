import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const openApiOperationSchema = z.object({
  summary: z.string().optional(),
  tags: z.array(z.string()).optional(),
  operationId: z.string().optional(),
});

const openApiDocumentSchema = z.object({
  paths: z.record(z.string(), z.record(z.string(), openApiOperationSchema)).default({}),
});

const ROOT_DIR = resolve(import.meta.dirname, '..');

function main(): void {
  const [command = 'help', ...args] = process.argv.slice(2);

  if (command === 'routes') {
    printRoutesTable();
    return;
  }

  if (command === 'make:feature') {
    const featureName = args[0];
    if (!featureName || !/^[a-z][a-z0-9-]*$/.test(featureName)) {
      process.stderr.write('Usage: pnpm bp make:feature <kebab-case-name>\n');
      process.exitCode = 1;
      return;
    }
    scaffoldFeature(featureName);
    return;
  }

  if (command === 'doctor') {
    runDoctor();
    return;
  }

  printHelp();
}

function printRoutesTable(): void {
  const specPath = resolve(ROOT_DIR, 'apps/api/openapi.json');
  if (!existsSync(specPath)) {
    process.stderr.write('Missing apps/api/openapi.json. Run `pnpm run api:sync` first.\n');
    process.exitCode = 1;
    return;
  }

  const { paths } = openApiDocumentSchema.parse(JSON.parse(readFileSync(specPath, 'utf8')));
  const rows: Array<{ method: string; path: string; tag: string; summary: string }> = [];

  for (const [routePath, methods] of Object.entries(paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (['get', 'post', 'put', 'patch', 'delete'].includes(method.toLowerCase())) {
        rows.push({
          method: method.toUpperCase(),
          path: routePath,
          tag: operation.tags?.[0] ?? 'General',
          summary: operation.summary ?? operation.operationId ?? '',
        });
      }
    }
  }

  const methodWidth = Math.max(6, ...rows.map((r) => r.method.length));
  const pathWidth = Math.max(4, ...rows.map((r) => r.path.length));
  const tagWidth = Math.max(3, ...rows.map((r) => r.tag.length));

  const header = `${'METHOD'.padEnd(methodWidth)}  ${'PATH'.padEnd(pathWidth)}  ${'TAG'.padEnd(tagWidth)}  SUMMARY\n`;
  process.stdout.write(header);
  process.stdout.write(`${'-'.repeat(header.length - 1)}\n`);

  for (const row of rows) {
    process.stdout.write(
      `${row.method.padEnd(methodWidth)}  ${row.path.padEnd(pathWidth)}  ${row.tag.padEnd(tagWidth)}  ${row.summary}\n`,
    );
  }
  process.stdout.write(`\nTotal: ${String(rows.length)} documented OpenAPI operations\n`);
}

function scaffoldFeature(featureName: string): void {
  const featureDir = resolve(ROOT_DIR, 'apps/api/src/features', featureName);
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
  tags: ['${pascalName}'],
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

  const handlersFile = `import { OpenAPIHono } from '@hono/zod-openapi';
import { list${pascalName}Route } from './${featureName}.routes.ts';
import { list${pascalName}Items } from './${featureName}.service.ts';

export function create${pascalName}Router() {
  return new OpenAPIHono().openapi(list${pascalName}Route, async (c) => {
    const items = await list${pascalName}Items();
    return c.json({ items }, 200);
  });
}
`;

  writeFileSync(resolve(featureDir, `${featureName}.routes.ts`), routesFile, 'utf8');
  writeFileSync(resolve(featureDir, `${featureName}.service.ts`), serviceFile, 'utf8');
  writeFileSync(resolve(featureDir, `${featureName}.handlers.ts`), handlersFile, 'utf8');

  process.stdout.write(
    `Scaffolded vertical-slice feature in apps/api/src/features/${featureName}/\n`,
  );
  process.stdout.write(
    `Next steps:\n  1. Register create${pascalName}Router() in apps/api/src/app.ts\n  2. Add routes to apps/api/scripts/export-openapi.ts\n  3. Run \`pnpm run api:sync\` to regenerate OpenAPI, Zod v4, MSW, and React Query hooks\n`,
  );
}

function runDoctor(): void {
  const checks: Array<{ label: string; command: string }> = [
    { label: 'Node.js', command: 'node -v' },
    { label: 'pnpm', command: 'pnpm -v' },
    {
      label: 'Varlock env schema',
      command: 'pnpm exec varlock load --agent >/dev/null && echo ok',
    },
    { label: 'ls-lint', command: 'pnpm run lint:ls >/dev/null && echo ok' },
  ];

  let failures = 0;
  for (const check of checks) {
    try {
      const output = execSync(check.command, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
      process.stdout.write(`[ok]   ${check.label}: ${output}\n`);
    } catch {
      failures += 1;
      process.stdout.write(`[fail] ${check.label}\n`);
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}

function printHelp(): void {
  process.stdout.write(`typescript-blueprint CLI (pnpm bp <command>)

Commands:
  routes                List all documented API endpoints from OpenAPI
  make:feature <name>   Scaffold a new API vertical-slice feature (kebab-case)
  doctor                Check local toolchain, Varlock schema, and filename lint
  help                  Show this message
`);
}

main();
