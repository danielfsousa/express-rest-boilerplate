import type { Meta, StoryObj } from '@storybook/react-vite';
import { StoreSwitcher } from '../../../web/src/features/stores/components/store-switcher.tsx';
import { withWebProviders } from '../../src/web-providers.tsx';

const meta: Meta<typeof StoreSwitcher> = {
  title: 'Web/Stores/Store Switcher',
  component: StoreSwitcher,
  decorators: [withWebProviders],
  args: {
    activeSlug: 'default',
  },
};

export default meta;
type Story = StoryObj<typeof StoreSwitcher>;

export const CurrentStore: Story = {};
