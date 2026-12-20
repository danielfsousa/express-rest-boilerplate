#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { cac } from 'cac';
import { runDoctorCommand } from './commands/doctor.ts';
import { runEmulatorsCommand } from './commands/emulators.ts';
import { runEnvExecCommand } from './commands/env-exec.ts';
import { runMakeFeatureCommand } from './commands/make-feature.ts';
import { runRoutesCommand } from './commands/routes.ts';
import { runSetupCommand } from './commands/setup.ts';
import { runSyncVersionsCommand } from './commands/sync-versions.ts';
import { parseCliArgs, scaffoldProject } from './index.ts';

const ROOT_DIR = resolve(import.meta.dirname, '../../..');

export function createBpCli(rootDir = ROOT_DIR) {
  const cli = cac('bp');

  cli
    .command('routes', 'List all documented OpenAPI endpoints')
    .option('--json', 'Output machine-readable JSON for scripts and agents')
    .action((options: { json?: boolean }) => {
      runRoutesCommand({ rootDir, json: options.json === true });
    });

  cli
    .command('doctor', 'Verify local toolchain, Varlock env schema, ls-lint, and version pins')
    .option('--json', 'Output machine-readable JSON for scripts and agents')
    .action((options: { json?: boolean }) => {
      runDoctorCommand({ rootDir, json: options.json === true });
    });

  cli
    .command('make:feature <name>', 'Scaffold a new API vertical-slice feature (kebab-case)')
    .action((featureName: string) => {
      runMakeFeatureCommand({ rootDir, featureName });
    });

  cli
    .command('sync:versions', 'Sync Node/Bun/pnpm pins from mise.toml (source of truth)')
    .option('--check', 'Fail if any file drifts from mise.toml instead of rewriting it')
    .option('--json', 'Output machine-readable JSON findings')
    .action((options: { check?: boolean; json?: boolean }) => {
      runSyncVersionsCommand({
        rootDir,
        check: options.check === true,
        json: options.json === true,
      });
    });

  cli
    .command('setup', 'Bootstrap dependencies, Varlock types, local infra, migrations, and seed')
    .action(() => {
      runSetupCommand({ rootDir });
    });

  cli
    .command('env:exec [...command]', 'Run a command with dynamic Docker and Portless service URLs')
    .allowUnknownOptions()
    .action((commandArgs: Array<string>) => {
      const separatorIndex = process.argv.indexOf('--');
      const passthrough =
        separatorIndex >= 0 ? process.argv.slice(separatorIndex + 1) : commandArgs;
      runEnvExecCommand({ rootDir, commandArgs: passthrough });
    });

  cli
    .command('emulators', 'Start local Bird email and Stripe emulators and sync templates')
    .action(async () => {
      await runEmulatorsCommand();
    });

  cli
    .command('create [project-name]', 'Scaffold a new project from typescript-blueprint')
    .option('--email <provider>', 'Default email adapter: console | resend | bird', {
      default: 'console',
    })
    .option('--payments <mode>', 'Default payment mode: fake | emulate', {
      default: 'fake',
    })
    .option('--no-jobs', 'Disable background jobs feature flag in .env.local')
    .option('--repo <url>', 'Override template git repository URL')
    .action(() => {
      const createIndex = process.argv.indexOf('create');
      const argv = createIndex >= 0 ? process.argv.slice(createIndex + 1) : [];
      const parsed = parseCliArgs(argv);
      if (!parsed.help) {
        scaffoldProject(parsed.options);
      }
    });

  cli.help();
  return cli;
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return realpathSync(import.meta.filename) === realpathSync(entry);
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  const cli = createBpCli();
  const parsed = cli.parse();
  if (!cli.matchedCommand && !parsed.options['help']) {
    if (cli.args.length > 0) {
      process.stderr.write(`Unknown command: ${cli.args.join(' ')}\n`);
      cli.outputHelp();
      process.exitCode = 1;
    } else if (process.argv.length <= 2) {
      cli.outputHelp();
    }
  }
}
