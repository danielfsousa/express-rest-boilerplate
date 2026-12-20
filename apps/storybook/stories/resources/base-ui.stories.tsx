import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, Heading, Text, VStack } from '@starter/ui';

const meta: Meta = {
  title: 'Resources/Base UI',
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Starter Stone uses Base UI as its accessible, headless primitive layer. Base UI publishes component documentation and interactive demos rather than a separate Storybook.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const OfficialDocumentation: Story = {
  render: () => (
    <Card>
      <VStack gap={3}>
        <Heading level={3}>Base UI</Heading>
        <Text color="secondary">
          Explore the upstream component API and interactive examples. Starter Stone wraps selected
          primitives with the project theme and accessible component conventions.
        </Text>
        <a href="https://base-ui.com/react/overview/quick-start" target="_blank" rel="noreferrer">
          <Button label="Open Base UI documentation" variant="secondary" />
        </a>
      </VStack>
    </Card>
  ),
};
