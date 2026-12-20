import type { Meta, StoryObj } from '@storybook/react-vite';
import { AdminDashboard } from '../../../web/src/features/admin/components/admin-dashboard.tsx';
import { withWebProviders } from '../../src/web-providers.tsx';

const meta: Meta<typeof AdminDashboard> = {
  title: 'Web/Admin/Admin Dashboard',
  component: AdminDashboard,
  decorators: [withWebProviders],
  parameters: {
    docs: {
      description: {
        component: 'Shows the SaaS overview from the in-browser admin API fixtures.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof AdminDashboard>;

export const Overview: Story = {};
