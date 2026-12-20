import type { Meta, StoryObj } from '@storybook/react-vite';
import { BookCatalog } from '../../../web/src/features/books/components/book-catalog.tsx';
import { withWebProviders } from '../../src/web-providers.tsx';

const meta: Meta<typeof BookCatalog> = {
  title: 'Web/Books/Book Catalog',
  component: BookCatalog,
  decorators: [withWebProviders],
  args: {
    storeSlug: 'default',
  },
  parameters: {
    docs: {
      description: {
        component: 'Uses the generated API client against the shared in-browser MSW fixtures.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof BookCatalog>;

export const PublishedBooks: Story = {};
