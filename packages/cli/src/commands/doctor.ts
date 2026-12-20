import { execSync } from 'node:child_process';
import { toErrorMessage } from '@starter/runtime/errors';
import { syncToolchainVersions } from './sync-versions.ts';

export interface DoctorCheckResult {
  label: string;
  ok: boolean;
  output: string;
}

export interface RunDoctorCommandParams {
  rootDir: string;
  json: boolean;
}

export function runDoctorCommand({ rootDir, json }: RunDoctorCommandParams): void {
  const shellChecks: Array<{ label: string; command: string }> = [
    { label: 'Node.js', command: 'node -v' },
    { label: 'pnpm', command: 'pnpm -v' },
    { label: 'Bun', command: 'bun -v' },
    {
      label: 'Varlock env schema',
      command: 'pnpm exec varlock load --agent >/dev/null && echo ok',
    },
    { label: 'ls-lint', command: 'pnpm run lint:ls >/dev/null && echo ok' },
  ];

  const results: Array<DoctorCheckResult> = shellChecks.map((check) => {
    try {
      const output = execSync(check.command, { cwd: rootDir, encoding: 'utf8' }).trim();
      return { label: check.label, ok: true, output };
    } catch (error: unknown) {
      return { label: check.label, ok: false, output: toErrorMessage(error, 'failed') };
    }
  });

  const versionFindings = syncToolchainVersions({ rootDir, write: false });
  results.push({
    label: 'mise.toml toolchain sync',
    ok: versionFindings.length === 0,
    output:
      versionFindings.length === 0 ? 'ok' : `${String(versionFindings.length)} drift finding(s)`,
  });

  const failures = results.filter((entry) => !entry.ok).length;

  if (json) {
    process.stdout.write(`${JSON.stringify({ ok: failures === 0, checks: results }, null, 2)}\n`);
  } else {
    for (const result of results) {
      const badge = result.ok ? '[ok]  ' : '[fail]';
      process.stdout.write(`${badge} ${result.label}: ${result.output}\n`);
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}
