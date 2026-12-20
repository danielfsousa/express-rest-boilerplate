import { describe, expect, test } from 'vite-plus/test';
import { buildLocalEnvOverrides, createCli, parseCliArgs } from './index.ts';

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
