import type { Preview } from '@storybook/react-vite';
import { setupWorker } from 'msw/browser';
import { createPreviewAnnotations } from 'msw-storybook-addon/preview';
import { createAppMockHandlers } from '../../web/src/test/msw-handlers.ts';
import { StarterThemeProvider } from '../../../packages/ui/src/web/starter-theme-provider.tsx';
import '../../../packages/ui/src/styles.css';

const mockUser = {
  id: 'storybook-admin',
  name: 'Ada Lovelace',
  email: 'ada@starter.test',
  role: 'admin',
  banned: false,
  emailVerified: true,
  createdAt: '2026-12-20T00:00:00.000Z',
} as const;

const appHandlers = createAppMockHandlers({ initialUser: mockUser }).handlers;

const mswAnnotations = createPreviewAnnotations(async () => {
  const worker = setupWorker(...appHandlers);
  await worker.start({ onUnhandledRequest: 'bypass' });
  return worker;
});

const preview: Preview = {
  ...mswAnnotations,
  globalTypes: {
    themeMode: {
      name: 'Theme Mode',
      description: 'Color scheme for Starter Stone theme',
      defaultValue: 'light',
      toolbar: {
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
          { value: 'system', title: 'System' },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const rawMode: unknown = context.globals['themeMode'];
      const mode: 'light' | 'dark' | 'system' =
        rawMode === 'dark' || rawMode === 'system' ? rawMode : 'light';
      return (
        <StarterThemeProvider mode={mode}>
          <Story />
        </StarterThemeProvider>
      );
    },
  ],
  parameters: {
    layout: 'padded',
    a11y: {
      test: 'todo',
    },
  },
};

export default preview;
