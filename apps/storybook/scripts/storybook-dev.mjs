import { spawn } from 'node:child_process';

const port = process.env.PORT ?? '0';
const host = process.env.HOST ?? '127.0.0.1';
const extraArgs = process.argv.slice(2);

const child = spawn('storybook', ['dev', '--no-open', '--host', host, '-p', port, ...extraArgs], {
  stdio: 'inherit',
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
