import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { varlockVitePlugin } from '@varlock/vite-integration';
import viteReact from '@vitejs/plugin-react';
import type { Plugin, PluginOption } from 'vite';
import { defineConfig } from 'vite-plus';

const srcDir = fileURLToPath(new URL('./src', import.meta.url));

function isVitePlugin(value: unknown): value is Plugin {
  return (
    typeof value === 'object' && value !== null && 'name' in value && typeof value.name === 'string'
  );
}

function toVitePlugins(value: unknown): Array<PluginOption> {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => toVitePlugins(entry));
  }
  if (isVitePlugin(value)) {
    return [value];
  }
  return [];
}

const varlockPlugins = toVitePlugins(varlockVitePlugin());

export default defineConfig({
  envPrefix: ['VITE_', 'PORTLESS_URL_'],
  resolve: {
    alias: {
      '#': srcDir,
    },
  },
  server: {
    port: Number(process.env['PORT'] ?? 0),
    host: process.env['HOST'] ?? '127.0.0.1',
    proxy: {
      '/api': {
        target: process.env['PORTLESS_URL_API'] ?? 'http://localhost',
        changeOrigin: true,
        ws: true,
      },
      '/docs': {
        target: process.env['PORTLESS_URL_API'] ?? 'http://localhost',
        changeOrigin: true,
      },
      '/openapi.json': {
        target: process.env['PORTLESS_URL_API'] ?? 'http://localhost',
        changeOrigin: true,
      },
      '/health': {
        target: process.env['PORTLESS_URL_API'] ?? 'http://localhost',
        changeOrigin: true,
      },
    },
  },
  plugins: [...varlockPlugins, tailwindcss(), tanstackStart(), viteReact()],
});
