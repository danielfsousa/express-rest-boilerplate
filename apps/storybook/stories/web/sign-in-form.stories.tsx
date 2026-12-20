import type { Meta, StoryObj } from '@storybook/react-vite';
import { SignInForm } from '../../../web/src/features/auth/components/sign-in-form.tsx';
import { withWebProviders } from '../../src/web-providers.tsx';

const meta: Meta<typeof SignInForm> = {
  title: 'Web/Authentication/Sign In Form',
  component: SignInForm,
  decorators: [withWebProviders],
};

export default meta;
type Story = StoryObj<typeof SignInForm>;

export const Default: Story = {};
