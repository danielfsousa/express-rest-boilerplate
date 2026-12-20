import { Banner, Button, Card, Heading, Text, TextInput, VStack } from '@starter/ui';
import { useForm } from '@tanstack/react-form';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { authClient } from '#/lib/auth-client.ts';
import { captureWebException, getErrorMessage } from '#/lib/sentry.ts';

export interface ResetPasswordFormProps {
  token: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const form = useForm({
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
    onSubmit: async ({ value }) => {
      setErrorMessage(null);
      if (!token) {
        setErrorMessage('Missing password reset token. Request a new reset link.');
        return;
      }
      if (value.newPassword.length < 8) {
        setErrorMessage('Password must be at least 8 characters long.');
        return;
      }
      if (value.newPassword !== value.confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
      try {
        const result = await authClient.resetPassword({
          newPassword: value.newPassword,
          token,
        });
        if (result.error) {
          setErrorMessage(result.error.message ?? 'Password reset failed');
          return;
        }
        await navigate({ to: '/auth/sign-in' });
      } catch (error: unknown) {
        captureWebException(error, { source: 'ResetPasswordForm', action: 'resetPassword' });
        setErrorMessage(getErrorMessage(error, 'Unable to reach authentication server'));
      }
    },
  });

  return (
    <Card className="mx-auto w-full max-w-md">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>Choose a new password</Heading>
            <Text color="secondary">Enter a strong password with at least 8 characters.</Text>
          </VStack>

          {errorMessage ? (
            <Banner status="error" title="Reset failed" description={errorMessage} />
          ) : null}

          <form.Field name="newPassword">
            {(field) => (
              <TextInput
                type="password"
                label="New password"
                value={field.state.value}
                onChange={field.handleChange}
                isRequired
                autoComplete="new-password"
              />
            )}
          </form.Field>

          <form.Field name="confirmPassword">
            {(field) => (
              <TextInput
                type="password"
                label="Confirm password"
                value={field.state.value}
                onChange={field.handleChange}
                isRequired
                autoComplete="new-password"
              />
            )}
          </form.Field>

          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting: boolean) => (
              <Button
                type="submit"
                label="Update password"
                variant="primary"
                isLoading={isSubmitting}
              />
            )}
          </form.Subscribe>

          <Link to="/auth/sign-in" className="text-sm text-ink-secondary hover:text-ink underline">
            Back to sign in
          </Link>
        </VStack>
      </form>
    </Card>
  );
}
