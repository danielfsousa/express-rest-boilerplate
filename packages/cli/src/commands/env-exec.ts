import { execFileSync, spawn } from 'node:child_process';

export interface RunEnvExecParams {
  rootDir: string;
  commandArgs: Array<string>;
}

export function runEnvExecCommand({ rootDir, commandArgs }: RunEnvExecParams): void {
  const cleaned = [...commandArgs];
  while (cleaned[0] === '--') {
    cleaned.shift();
  }
  const [command, ...args] = cleaned;

  if (!command) {
    process.stderr.write(
      'Pass a command to run after `--`, e.g. `pnpm bp env:exec -- portless`.\n',
    );
    process.exitCode = 1;
    return;
  }

  const environment = { ...process.env };
  const databasePort = getPublishedPort({
    cwd: rootDir,
    service: 'postgres',
    containerPort: '5432',
  });

  environment['DATABASE_URL'] =
    `postgres://app_user:app_password@127.0.0.1:${databasePort}/bookstore`;
  environment['DATABASE_DIRECT_URL'] =
    `postgres://app_user:app_password@127.0.0.1:${databasePort}/bookstore`;
  environment['DATABASE_ADMIN_URL'] =
    `postgres://postgres:postgres@127.0.0.1:${databasePort}/bookstore`;
  const flociPort = getPublishedPort({
    cwd: rootDir,
    service: 'floci',
    containerPort: '4566',
    required: false,
  });
  environment['PORTLESS_URL_API'] ??= getPortlessUrl(rootDir, 'api');
  environment['PORTLESS_URL_WEB'] ??= getPortlessUrl(rootDir, 'web');
  if (flociPort) {
    const flociUrl = `http://127.0.0.1:${flociPort}`;
    environment['S3_ENDPOINT'] = flociUrl;
    environment['PORTLESS_URL_S3'] = flociUrl;
  } else {
    environment['PORTLESS_URL_S3'] ??= getPortlessUrl(rootDir, 's3');
    environment['S3_ENDPOINT'] ??= environment['PORTLESS_URL_S3'];
  }

  const telemetryPort = getPublishedPort({
    cwd: rootDir,
    service: 'grafana',
    containerPort: '4318',
    required: false,
  });
  if (telemetryPort) {
    environment['OTEL_EXPORTER_OTLP_ENDPOINT'] = `http://127.0.0.1:${telemetryPort}`;
  }

  const child = spawn(command, args, {
    cwd: rootDir,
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
}

function getPublishedPort({
  cwd,
  service,
  containerPort,
  required = true,
}: {
  cwd: string;
  service: string;
  containerPort: string;
  required?: boolean;
}): string | undefined {
  try {
    const output = execFileSync('docker', ['compose', 'port', service, containerPort], {
      cwd,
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

function getPortlessUrl(cwd: string, name: string): string {
  return execFileSync('portless', ['get', name], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}
