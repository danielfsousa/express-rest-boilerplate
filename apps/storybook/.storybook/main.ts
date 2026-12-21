import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { varlockVitePlugin } from '@varlock/vite-integration';
import type { StorybookConfig } from '@storybook/react-vite';
import type { Plugin, PluginOption } from 'vite';
import { mergeConfig } from 'vite';

const webSource = fileURLToPath(new URL('../../web/src/', import.meta.url));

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

const config: StorybookConfig = {
  stories: ['../stories/**/*.stories.@(ts|tsx)', '../../../packages/ui/src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-mcp'],
  framework: '@storybook/react-vite',
  features: {
    componentsManifest: true,
  },
  async viteFinal(config) {
    return mergeConfig(config, {
      resolve: {
        conditions: ['@starter/source'],
        alias: [{ find: /^#\//, replacement: webSource }],
      },
      plugins: [...varlockPlugins, tailwindcss()],
    });
  },
};

export default config;
