import { Banner, Button, Card, Heading, Text, TextInput, VStack } from '@starter/ui';
import { useForm } from '@tanstack/react-form';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { authClient } from '#/lib/auth-client.ts';
import { captureWebException, getErrorMessage } from '#/lib/sentry.ts';

export function ForgotPasswordForm() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const form = useForm({
    defaultValues: {
      email: '',
    },
    onSubmit: async ({ value }) => {
      setErrorMessage(null);
      try {
        const result = await authClient.requestPasswordReset({
          email: value.email,
          redirectTo: `${window.location.origin}/auth/reset-password`,
        });
        if (result.error) {
          setErrorMessage(result.error.message ?? 'Could not request password reset');
          return;
        }
        setSubmitted(true);
      } catch (error: unknown) {
        captureWebException(error, {
          source: 'ForgotPasswordForm',
          action: 'requestPasswordReset',
        });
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
            <Heading level={2}>Reset your password</Heading>
            <Text color="secondary">
              Enter your email address and we will send you a password reset link.
            </Text>
          </VStack>

          {errorMessage ? (
            <Banner status="error" title="Request failed" description={errorMessage} />
          ) : null}

          {submitted ? (
            <Banner
              status="success"
              title="Check your email"
              description="If an account exists for that email, a reset link has been sent."
            />
          ) : (
            <>
              <form.Field name="email">
                {(field) => (
                  <TextInput
                    type="email"
                    label="Email"
                    value={field.state.value}
                    onChange={field.handleChange}
                    isRequired
                    autoComplete="email"
                    placeholder="you@example.com"
                  />
                )}
              </form.Field>

              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(isSubmitting: boolean) => (
                  <Button
                    type="submit"
                    label="Send reset link"
                    variant="primary"
                    isLoading={isSubmitting}
                  />
                )}
              </form.Subscribe>
            </>
          )}

          <Link to="/auth/sign-in" className="text-sm text-ink-secondary hover:text-ink underline">
            Back to sign in
          </Link>
        </VStack>
      </form>
    </Card>
  );
}
