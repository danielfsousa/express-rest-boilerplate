import { execFileSync, spawn } from 'node:child_process';

const childCommand = process.argv.slice(2).filter((argument) => argument !== '--');
const [command, ...commandArgs] = childCommand;

if (!command) {
  throw new Error('Pass a command to run after resolving local service endpoints.');
}

const environment = { ...process.env };
const databasePort = getPublishedPort('postgres', '5432');

environment['DATABASE_URL'] =
  `postgres://app_user:app_password@127.0.0.1:${databasePort}/bookstore`;
environment['DATABASE_DIRECT_URL'] =
  `postgres://app_user:app_password@127.0.0.1:${databasePort}/bookstore`;
environment['DATABASE_ADMIN_URL'] =
  `postgres://postgres:postgres@127.0.0.1:${databasePort}/bookstore`;
environment['PORTLESS_URL_API'] ??= getPortlessUrl('api');
environment['PORTLESS_URL_WEB'] ??= getPortlessUrl('web');
environment['PORTLESS_URL_S3'] ??= getPortlessUrl('s3');
environment['S3_ENDPOINT'] ??= environment['PORTLESS_URL_S3'];

const telemetryPort = getPublishedPort('grafana', '4318', false);
if (telemetryPort) {
  environment['OTEL_EXPORTER_OTLP_ENDPOINT'] = `http://127.0.0.1:${telemetryPort}`;
}

const child = spawn(command, commandArgs, {
  stdio: 'inherit',
  env: environment,
});

child.on('error', (error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exitCode = code ?? 0;
});

function getPublishedPort(
  service: string,
  containerPort: string,
  required = true,
): string | undefined {
  try {
    const output = execFileSync('docker', ['compose', 'port', service, containerPort], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const match = output.match(/:(\d+)$/);
    if (match?.[1]) {
      return match[1];
    }
  } catch {
    if (!required) {
      return undefined;
    }
  }

  if (required) {
    throw new Error(
      `Could not resolve the published ${service} service endpoint. Start it with pnpm run infra:up.`,
    );
  }
  return undefined;
}

function getPortlessUrl(name: string): string {
  return execFileSync('portless', ['get', name], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}
