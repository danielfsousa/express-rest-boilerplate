import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '../../components/app-layout.tsx';
import { ResetPasswordForm } from '../../features/auth/index.ts';

interface ResetPasswordSearch {
  token: string;
}

export const Route = createFileRoute('/auth/reset-password')({
  validateSearch: (search): ResetPasswordSearch => ({
    token: typeof search['token'] === 'string' ? search['token'] : '',
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch();
  return (
    <AppLayout>
      <ResetPasswordForm token={token} />
    </AppLayout>
  );
}
