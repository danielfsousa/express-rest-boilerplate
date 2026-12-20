import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppLayout } from '../../../web/src/components/app-layout.tsx';
import { Card, Text, VStack } from '@starter/ui';
import { withWebProviders } from '../../src/web-providers.tsx';

const meta: Meta<typeof AppLayout> = {
  title: 'Web/App Layout',
  component: AppLayout,
  decorators: [withWebProviders],
  args: {
    title: 'Merchant Console',
    children: (
      <Card>
        <VStack gap={2}>
          <Text type="label">Welcome back</Text>
          <Text color="secondary">Manage your catalog, orders, and store settings.</Text>
        </VStack>
      </Card>
    ),
  },
};

export default meta;
type Story = StoryObj<typeof AppLayout>;

export const MerchantHome: Story = {};

export const WithPageActions: Story = {
  args: {
    headerActions: <Text color="secondary">Last synced just now</Text>,
  },
};
