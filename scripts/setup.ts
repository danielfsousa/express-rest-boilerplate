import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

interface SetupStep {
  label: string;
  command: string;
  args: Array<string>;
  optional?: boolean;
}

function main(): void {
  writeLine('Setting up typescript-blueprint...');

  const nodeMajor = Number(process.versions.node.split('.')[0]);
  if (Number.isNaN(nodeMajor) || nodeMajor < 26) {
    writeWarn(`⚠ Node.js >= 26 is recommended (detected ${process.versions.node}).`);
  }

  runCommand({
    label: 'Installing workspace dependencies',
    command: 'pnpm',
    args: ['install'],
  });

  runCommand({
    label: 'Validating environment schemas and generating types',
    command: 'pnpm',
    args: ['run', 'env:codegen'],
  });

  if (checkDockerAvailable()) {
    const started = runCommand({
      label: 'Starting local PostgreSQL and S3 containers',
      command: 'pnpm',
      args: ['run', 'infra:up'],
      optional: true,
    });
    if (started && existsSync('packages/db/package.json')) {
      runCommand({
        label: 'Running database migrations',
        command: 'pnpm',
        args: ['run', 'with:local-services', '--', 'pnpm', '--filter', '@starter/db', 'db:migrate'],
        optional: true,
      });
      runCommand({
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

function runCommand(step: SetupStep): boolean {
  writeLine(`\n▸ ${step.label}...`);
  try {
    execFileSync(step.command, step.args, { stdio: 'inherit' });
    return true;
  } catch {
    if (step.optional) {
      writeWarn(`  ⚠ Skipped optional step: ${step.label}`);
      return false;
    }
    throw new Error(`Setup failed during: ${step.label}`);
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

main();
