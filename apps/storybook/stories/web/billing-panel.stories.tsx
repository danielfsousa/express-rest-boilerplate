import type { Meta, StoryObj } from '@storybook/react-vite';
import { BillingPanel } from '../../../web/src/features/billing/components/billing-panel.tsx';
import { withWebProviders } from '../../src/web-providers.tsx';

const meta: Meta<typeof BillingPanel> = {
  title: 'Web/Billing/Billing Panel',
  component: BillingPanel,
  decorators: [withWebProviders],
  args: {
    storeSlug: 'default',
  },
  parameters: {
    docs: {
      description: {
        component: 'Displays a store subscription using the local fake payment flow.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof BillingPanel>;

export const FreePlan: Story = {};
