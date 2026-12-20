import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * `mise.toml` is the single source of truth for the Node.js, Bun, and pnpm versions.
 * Everything else (`engines`, `packageManager`, `@types/*`, `@tsconfig/node*`, Dockerfile
 * build args) is derived from it by `pnpm bp sync:versions` and verified by
 * `pnpm bp sync:versions --check` in Lefthook and CI. CI installs the toolchain
 * straight from `mise.toml` through `.github/actions/setup-toolchain`.
 */

export interface ToolchainVersions {
  node: string;
  nodeMajor: string;
  bun: string;
  pnpm: string;
}

export interface SyncToolchainParams {
  rootDir: string;
  write: boolean;
}

export interface ToolchainFinding {
  file: string;
  message: string;
}

interface FileRule {
  file: string;
  description: string;
  pattern: RegExp;
  replacement: (versions: ToolchainVersions) => string;
}

export function syncToolchainVersions({
  rootDir,
  write,
}: SyncToolchainParams): Array<ToolchainFinding> {
  const versions = readToolchainVersions(join(rootDir, 'mise.toml'));
  const drift: Array<ToolchainFinding> = [];

  for (const rule of buildFileRules()) {
    const path = join(rootDir, rule.file);
    const before = readFileSync(path, 'utf8');
    if (!rule.pattern.test(before)) {
      drift.push({ file: rule.file, message: `${rule.description}: pattern not found` });
      continue;
    }
    const after = before.replace(rule.pattern, rule.replacement(versions));
    if (after === before) {
      continue;
    }
    drift.push({
      file: rule.file,
      message: `${rule.description} is out of sync with mise.toml`,
    });
    if (write) {
      writeFileSync(path, after, 'utf8');
    }
  }

  const unfixable = findHardcodedToolchainPins(rootDir);
  const unresolvedPatterns = drift.filter((finding) =>
    finding.message.endsWith('pattern not found'),
  );
  return write ? [...unresolvedPatterns, ...unfixable] : [...drift, ...unfixable];
}

export function readToolchainVersions(misePath: string): ToolchainVersions {
  const toml = readFileSync(misePath, 'utf8');
  const node = readToolVersion(toml, 'node');
  return {
    node,
    nodeMajor: node.split('.')[0] ?? node,
    bun: readToolVersion(toml, 'bun'),
    pnpm: readToolVersion(toml, 'pnpm'),
  };
}

function readToolVersion(toml: string, tool: string): string {
  const match = new RegExp(String.raw`^${tool}\s*=\s*"(\d+\.\d+\.\d+)"\s*$`, 'm').exec(toml);
  if (!match?.[1]) {
    throw new Error(`mise.toml must pin an exact ${tool} version (e.g. ${tool} = "1.2.3")`);
  }
  return match[1];
}

function buildFileRules(): Array<FileRule> {
  return [
    {
      file: 'package.json',
      description: 'packageManager',
      pattern: /("packageManager":\s*)"pnpm@[^"]+"/,
      replacement: (v) => `$1"pnpm@${v.pnpm}"`,
    },
    {
      file: 'package.json',
      description: 'engines.node',
      pattern: /("engines":\s*\{\s*"node":\s*)"[^"]+"/,
      replacement: (v) => `$1">=${v.node} <${String(Number(v.nodeMajor) + 1)}"`,
    },
    {
      file: 'packages/cli/package.json',
      description: 'engines.node',
      pattern: /("engines":\s*\{\s*"node":\s*)"[^"]+"/,
      replacement: (v) => `$1">=${v.node} <${String(Number(v.nodeMajor) + 1)}"`,
    },
    {
      file: 'pnpm-workspace.yaml',
      description: "catalog '@types/node'",
      pattern: /('@types\/node':\s*)\S+/,
      replacement: (v) => `$1^${v.nodeMajor}.0.0`,
    },
    {
      file: 'pnpm-workspace.yaml',
      description: "catalog '@types/bun'",
      pattern: /('@types\/bun':\s*)\S+/,
      replacement: (v) => `$1${v.bun}`,
    },
    {
      file: 'pnpm-workspace.yaml',
      description: "catalog '@tsconfig/node<major>'",
      pattern: /'@tsconfig\/node\d+':\s*\S+/,
      replacement: (v) => `'@tsconfig/node${v.nodeMajor}': ^${v.nodeMajor}.0.0`,
    },
    {
      file: 'tsconfig.base.json',
      description: 'extends @tsconfig/node<major>',
      pattern: /"extends":\s*"@tsconfig\/node\d+\/tsconfig\.json"/,
      replacement: (v) => `"extends": "@tsconfig/node${v.nodeMajor}/tsconfig.json"`,
    },
    {
      file: 'Dockerfile',
      description: 'ARG NODE_VERSION',
      pattern: /^ARG NODE_VERSION=.*$/m,
      replacement: (v) => `ARG NODE_VERSION=${v.node}`,
    },
    {
      file: 'Dockerfile',
      description: 'ARG NODE_MAJOR',
      pattern: /^ARG NODE_MAJOR=.*$/m,
      replacement: (v) => `ARG NODE_MAJOR=${v.nodeMajor}`,
    },
    {
      file: 'Dockerfile',
      description: 'ARG BUN_VERSION',
      pattern: /^ARG BUN_VERSION=.*$/m,
      replacement: (v) => `ARG BUN_VERSION=${v.bun}`,
    },
  ];
}

/**
 * Flags version pins that bypass `mise.toml`: literal `node-version` / `bun-version` in
 * workflows and `@types/node`, `@types/bun`, or `@tsconfig/node*` outside the pnpm catalog.
 */
function findHardcodedToolchainPins(rootDir: string): Array<ToolchainFinding> {
  const findings: Array<ToolchainFinding> = [];

  for (const file of listFiles(join(rootDir, '.github'), /\.ya?ml$/)) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      if (/^\s*(node|bun)-version:\s*\S+/.test(line)) {
        findings.push({
          file: relative(rootDir, file),
          message: `line ${String(index + 1)}: hardcoded toolchain pin; use .github/actions/setup-toolchain (reads mise.toml)`,
        });
      }
    });
  }

  for (const file of listPackageJsonFiles(rootDir)) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      const match = /"(@types\/node|@types\/bun|@tsconfig\/node\d+)":\s*"([^"]+)"/.exec(line);
      if (match && match[2] !== 'catalog:') {
        findings.push({
          file: relative(rootDir, file),
          message: `line ${String(index + 1)}: ${match[1] ?? ''} must use "catalog:" (pin lives in pnpm-workspace.yaml, derived from mise.toml)`,
        });
      }
    });
  }

  return findings;
}

function listPackageJsonFiles(rootDir: string): Array<string> {
  const files = [join(rootDir, 'package.json')];
  for (const group of ['apps', 'packages']) {
    const groupDir = join(rootDir, group);
    if (!existsSync(groupDir)) {
      continue;
    }
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      const candidate = join(groupDir, entry.name, 'package.json');
      if (entry.isDirectory() && existsSync(candidate)) {
        files.push(candidate);
      }
    }
  }
  return files;
}

function listFiles(dir: string, pattern: RegExp): Array<string> {
  if (!existsSync(dir)) {
    return [];
  }
  const files: Array<string> = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(path, pattern));
    } else if (pattern.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}
