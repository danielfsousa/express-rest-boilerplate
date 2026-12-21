import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { OpenAPIHono } from '@hono/zod-openapi';
import { createDb } from '@starter/db';
import { createMailer } from '@starter/email';
import { createLogger } from '@starter/runtime';
import { createMemoryStorage } from '@starter/runtime/storage';
import { createContainer } from '../src/container.ts';
import { createAuth } from '../src/features/auth/auth.service.ts';
import { createStripeClient } from '../src/features/billing/billing.service.ts';
import { OPENAPI_DOCUMENT_CONFIG } from '../src/openapi.ts';
import { registerRoutes } from '../src/routes.ts';

const currentDir = import.meta.dirname;
const outputPath = resolve(currentDir, '../../../packages/contracts/openapi.json');

const dbHandle = createDb('postgres://localhost/openapi_export', 1);
const auth = createAuth({
  db: dbHandle.db,
  secret: 'openapi-export-placeholder-secret-32chars',
  baseURL: 'http://localhost',
  trustedOrigins: ['http://localhost'],
  mailer: createMailer({ provider: 'noop', fromEmail: 'noop@localhost' }),
});

const app = new OpenAPIHono();
const container = createContainer({
  dbHealth: dbHandle,
  logger: createLogger({ level: 'silent', format: 'json', otelEnabled: false }),
  db: dbHandle.db,
  auth,
  storage: createMemoryStorage(),
  stripeClient: createStripeClient({ secretKey: 'sk_test_openapi_export' }),
});

registerRoutes(app, container);

const document = app.getOpenAPI31Document(OPENAPI_DOCUMENT_CONFIG);
await dbHandle.close();

writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
process.stdout.write(`Wrote OpenAPI 3.1 spec to ${outputPath}\n`);
