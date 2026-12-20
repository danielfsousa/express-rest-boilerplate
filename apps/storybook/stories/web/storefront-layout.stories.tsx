import type { Meta, StoryObj } from '@storybook/react-vite';
import { StorefrontLayout } from '../../../web/src/components/storefront-layout.tsx';
import { Card, Heading, Text, VStack } from '@starter/ui';
import { withWebProviders } from '../../src/web-providers.tsx';

const meta: Meta<typeof StorefrontLayout> = {
  title: 'Web/Storefront Layout',
  component: StorefrontLayout,
  decorators: [withWebProviders],
  args: {
    storeName: 'Field Notes Books',
    storeSlug: 'field-notes',
    children: (
      <Card>
        <VStack gap={2}>
          <Heading level={2}>Independent books, thoughtfully chosen</Heading>
          <Text color="secondary">Browse new releases and staff recommendations.</Text>
        </VStack>
      </Card>
    ),
  },
};

export default meta;
type Story = StoryObj<typeof StorefrontLayout>;

export const Storefront: Story = {};
