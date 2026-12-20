import { resolve } from 'node:path';
import { describe, expect, test } from 'vite-plus/test';
import { createBpCli } from './bp.ts';
import { collectOpenApiRoutes } from './commands/routes.ts';
import { buildLocalEnvOverrides, createCli, parseCliArgs } from './index.ts';

const ROOT_DIR = resolve(import.meta.dirname, '../../..');

describe('create-typescript-blueprint CLI', () => {
  test('parses runtime settings and the background job option', () => {
    const result = parseCliArgs(['My SaaS App', '--email', 'resend', '--payments', 'emulate']);

    expect(result.help).toBe(false);
    if (!result.help) {
      expect(result.options.projectName).toBe('my-saas-app');
      expect(result.options.emailProvider).toBe('resend');
      expect(result.options.paymentMode).toBe('emulate');
      expect(result.options.enableJobs).toBe(true);

      const envFile = buildLocalEnvOverrides(result.options);
      expect(envFile).toContain('EMAIL_PROVIDER=resend');
      expect(envFile).toContain('PAYMENT_MODE=emulate');
      expect(envFile).toContain('FEATURE_JOBS_ENABLED=true');
    }
  });

  test('returns help output when --help is passed', () => {
    const result = parseCliArgs(['--help']);
    expect(result.help).toBe(true);
    expect(createCli().name).toBe('create-typescript-blueprint');
  });
});

describe('bp unified CLI', () => {
  test('registers all expected workspace commands', () => {
    const cli = createBpCli(ROOT_DIR);
    const names = cli.commands.map((command) => command.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'routes',
        'doctor',
        'make:feature',
        'sync:versions',
        'setup',
        'env:exec',
        'emulators',
        'create',
      ]),
    );
  });

  test('collects documented OpenAPI routes for JSON and table output', () => {
    const routes = collectOpenApiRoutes(ROOT_DIR);
    expect(routes.length).toBeGreaterThan(10);
    expect(routes.some((route) => route.path === '/health/live' && route.method === 'GET')).toBe(
      true,
    );
  });
});
