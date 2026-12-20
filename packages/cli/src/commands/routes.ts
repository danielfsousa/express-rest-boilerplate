import { existsSync, readFileSync } from 'node:fs';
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

export interface RouteRow {
  method: string;
  path: string;
  tag: string;
  operationId: string;
  summary: string;
}

export interface RunRoutesCommandParams {
  rootDir: string;
  json: boolean;
}

export function collectOpenApiRoutes(rootDir: string): Array<RouteRow> {
  const specPath = resolve(rootDir, 'packages/contracts/openapi.json');
  if (!existsSync(specPath)) {
    throw new Error('Missing packages/contracts/openapi.json. Run `pnpm run api:sync` first.');
  }

  const { paths } = openApiDocumentSchema.parse(JSON.parse(readFileSync(specPath, 'utf8')));
  const rows: Array<RouteRow> = [];

  for (const [routePath, methods] of Object.entries(paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (['get', 'post', 'put', 'patch', 'delete'].includes(method.toLowerCase())) {
        rows.push({
          method: method.toUpperCase(),
          path: routePath,
          tag: operation.tags?.[0] ?? 'General',
          operationId: operation.operationId ?? '',
          summary: operation.summary ?? operation.operationId ?? '',
        });
      }
    }
  }

  return rows;
}

export function runRoutesCommand({ rootDir, json }: RunRoutesCommandParams): void {
  let rows: Array<RouteRow>;
  try {
    rows = collectOpenApiRoutes(rootDir);
  } catch (error: unknown) {
    const message =
      typeof error === 'object' && error !== null && 'message' in error
        ? String(error.message)
        : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
    return;
  }

  if (json) {
    process.stdout.write(`${JSON.stringify({ total: rows.length, routes: rows }, null, 2)}\n`);
    return;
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
