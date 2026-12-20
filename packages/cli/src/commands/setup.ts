import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { toErrorMessage } from '@starter/runtime/errors';
import { readToolchainVersions } from './sync-versions.ts';

interface SetupStep {
  label: string;
  command: string;
  args: Array<string>;
  optional?: boolean;
}

export interface RunSetupParams {
  rootDir: string;
}

export function runSetupCommand({ rootDir }: RunSetupParams): void {
  writeLine('Setting up typescript-blueprint...');

  const expectedNodeMajor = Number(readToolchainVersions(join(rootDir, 'mise.toml')).nodeMajor);
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  if (Number.isNaN(nodeMajor) || nodeMajor < expectedNodeMajor) {
    writeWarn(
      `⚠ Node.js >= ${String(expectedNodeMajor)} is recommended (detected ${process.versions.node}).`,
    );
  }

  runStep(rootDir, {
    label: 'Installing workspace dependencies',
    command: 'pnpm',
    args: ['install'],
  });

  runStep(rootDir, {
    label: 'Validating environment schemas and generating types',
    command: 'pnpm',
    args: ['run', 'env:codegen'],
  });

  if (checkDockerAvailable()) {
    const started = runStep(rootDir, {
      label: 'Starting local PostgreSQL and S3 containers',
      command: 'pnpm',
      args: ['run', 'infra:up'],
      optional: true,
    });
    if (started && existsSync(join(rootDir, 'packages/db/package.json'))) {
      runStep(rootDir, {
        label: 'Running database migrations',
        command: 'pnpm',
        args: ['run', 'with:local-services', '--', 'pnpm', '--filter', '@starter/db', 'db:migrate'],
        optional: true,
      });
      runStep(rootDir, {
        label: 'Seeding development data',
        command: 'pnpm',
        args: ['run', 'with:local-services', '--', 'pnpm', '--filter', '@starter/db', 'db:seed'],
        optional: true,
      });
    }
  } else {
    writeWarn('\n⚠ Docker is not running — skipped starting PostgreSQL/S3 and running migrations.');
    writeWarn(
      '  Start Docker (or OrbStack), then run: pnpm run infra:up && pnpm --filter @starter/db db:migrate && pnpm --filter @starter/db db:seed',
    );
  }

  writeLine('\n✅ Setup complete! Start developing with:');
  writeLine('   pnpm run dev:all    # Start infra + API + Web + Worker via Portless');
  writeLine('   pnpm run storybook  # Open the @starter/ui component catalog');
}

function runStep(cwd: string, step: SetupStep): boolean {
  writeLine(`\n▸ ${step.label}...`);
  try {
    execFileSync(step.command, step.args, { cwd, stdio: 'inherit' });
    return true;
  } catch (error: unknown) {
    const detail = toErrorMessage(error, 'command failed');
    if (step.optional) {
      writeWarn(`  ⚠ Skipped optional step (${step.label}): ${detail}`);
      return false;
    }
    throw new Error(`Setup failed during "${step.label}": ${detail}`, { cause: error });
  }
}

function checkDockerAvailable(): boolean {
  try {
    execFileSync('docker', ['info'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function writeLine(message: string): void {
  process.stdout.write(`${message}\n`);
}

function writeWarn(message: string): void {
  process.stderr.write(`${message}\n`);
}
