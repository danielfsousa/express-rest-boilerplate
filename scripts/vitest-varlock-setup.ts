import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initVarlockEnv } from 'varlock/env';

const rootDir = resolve(import.meta.dirname, '..');
const varlockBin = resolve(rootDir, 'node_modules/.bin/varlock');

interface VarlockEnvelope {
  config?: object;
}

function isPlainObject(value: unknown): value is VarlockEnvelope {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function loadSchema(cwd: string): VarlockEnvelope {
  const raw = execFileSync(varlockBin, ['load', '--format', 'json-full', '--compact'], {
    cwd,
    encoding: 'utf8',
  });
  const parsed: unknown = JSON.parse(raw);
  if (!isPlainObject(parsed)) {
    throw new Error(`Unexpected varlock output for ${cwd}`);
  }
  return parsed;
}

const rootEnv = loadSchema(rootDir);
const apiEnv = loadSchema(resolve(rootDir, 'apps/api'));
const webEnv = loadSchema(resolve(rootDir, 'apps/web'));

const merged = {
  ...rootEnv,
  config: {
    ...rootEnv.config,
    ...apiEnv.config,
    ...webEnv.config,
  },
};
Reflect.set(globalThis, '__varlockLoadedEnv', merged);
process.env.__VARLOCK_ENV = JSON.stringify(merged);
initVarlockEnv();
