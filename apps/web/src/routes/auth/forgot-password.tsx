import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '../../components/app-layout.tsx';
import { ForgotPasswordForm } from '../../features/auth/index.ts';

export const Route = createFileRoute('/auth/forgot-password')({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  return (
    <AppLayout>
      <ForgotPasswordForm />
    </AppLayout>
  );
}
