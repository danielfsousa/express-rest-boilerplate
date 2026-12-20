import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { OpenAPIHono } from '@hono/zod-openapi';
import { OPENAPI_DOCUMENT_CONFIG } from '../src/openapi.ts';
import { OPENAPI_ROUTE_GROUPS } from '../src/routes.ts';

const currentDir = import.meta.dirname;
const outputPath = resolve(currentDir, '../../../packages/contracts/openapi.json');

function joinOpenApiPath(prefix: string, routePath: string): string {
  if (routePath === '/') {
    return prefix;
  }
  return `${prefix}${routePath}`;
}

const app = new OpenAPIHono();
for (const group of OPENAPI_ROUTE_GROUPS) {
  for (const route of group.routes) {
    app.openAPIRegistry.registerPath({
      ...route,
      path: joinOpenApiPath(group.prefix, route.path),
    });
  }
}

const document = app.getOpenAPI31Document(OPENAPI_DOCUMENT_CONFIG);

writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
process.stdout.write(`Wrote OpenAPI 3.1 spec to ${outputPath}\n`);
