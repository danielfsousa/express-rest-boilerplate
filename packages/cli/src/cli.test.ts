import { describe, expect, test } from 'vite-plus/test';
import { buildLocalEnvOverrides, formatHelpText, parseCliArgs } from './index.ts';

describe('create-typescript-blueprint CLI', () => {
  test('parses defaults and feature flags accurately', () => {
    const result = parseCliArgs([
      'My SaaS App',
      '--email',
      'resend',
      '--payments',
      'emulate',
      '--no-realtime',
    ]);

    expect(result.help).toBe(false);
    if (!result.help) {
      expect(result.options.projectName).toBe('my-saas-app');
      expect(result.options.emailProvider).toBe('resend');
      expect(result.options.paymentMode).toBe('emulate');
      expect(result.options.enableJobs).toBe(true);
      expect(result.options.enableRealtime).toBe(false);
      expect(result.options.enableI18n).toBe(true);

      const envFile = buildLocalEnvOverrides(result.options);
      expect(envFile).toContain('EMAIL_PROVIDER=resend');
      expect(envFile).toContain('PAYMENT_MODE=emulate');
      expect(envFile).toContain('FEATURE_REALTIME_ENABLED=false');
    }
  });

  test('returns help output when --help is passed', () => {
    const result = parseCliArgs(['--help']);
    expect(result.help).toBe(true);
    expect(formatHelpText()).toContain('create-typescript-blueprint');
  });
});
